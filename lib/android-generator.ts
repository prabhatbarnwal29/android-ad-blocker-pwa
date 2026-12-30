import { collectCompiledDomains, getResolvedDnsHostname } from './rule-engine';
import type {
  AndroidBuildConfig,
  DnsProfile,
  GeneratedProjectFile,
  NullGateState,
  OemId,
} from './types';

export const DNS_UPSTREAM_IPS: Record<string, string> = {
  'adguard-default': '94.140.14.14',
  'adguard-family': '94.140.14.15',
  'controld-p2': '76.76.2.11',
  'mullvad-base': '194.242.2.4',
  'mullvad-extended': '194.242.2.5',
  'mullvad-all': '194.242.2.9',
  'nextdns-custom': '45.90.28.0',
};

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function isValidPackageId(pkg: string): boolean {
  return /^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]*){1,5}$/.test(pkg.trim());
}

const OEM_AD_PACKAGES: Record<OemId, { title: string; packages: { id: string; note: string }[]; extraTips: string[] }> = {
  xiaomi: {
    title: 'Xiaomi / Redmi / POCO (MIUI & HyperOS)',
    packages: [
      { id: 'com.miui.msa.global', note: 'MIUI System Ads daemon (primary system banner & folder ad engine)' },
      { id: 'com.miui.analytics', note: 'Background advertising analytics & telemetry service' },
      { id: 'com.miui.systemAdSolution', note: 'Regional MIUI ad framework (if present)' },
      { id: 'com.xiaomi.joyose', note: 'Promotional/telemetry component (re-enable if gaming frame limits behave oddly)' },
      { id: 'com.miui.daemon', note: 'Diagnostic & promotion collection daemon' },
    ],
    extraTips: [
      'Disable "Get recommendations" inside Files, Cleaner, Security, and Music app settings.',
      'Turn off Lock Screen Wallpaper Carousel / Glance if enabled.',
    ],
  },
  samsung: {
    title: 'Samsung One UI',
    packages: [
      { id: 'com.samsung.android.rubin.app', note: 'Customization Service driving personalized ads across Galaxy apps' },
      { id: 'com.samsung.android.app.spage', note: 'Samsung Free / sponsored news feed card' },
      { id: 'com.samsung.android.game.gametools', note: 'Optional: disables promotional overlays inside Game Launcher' },
    ],
    extraTips: [
      'Turn off Marketing Information inside Samsung Account → Security & privacy.',
      'Disable Customization Service under Settings → Security and privacy → More privacy settings.',
    ],
  },
  oneplus: {
    title: 'OnePlus / Oppo / Realme (OxygenOS / ColorOS)',
    packages: [
      { id: 'com.heytap.market', note: 'App Market promotional notifications & ad cards (re-enable to update OEM apps)' },
      { id: 'com.heytap.pictorial', note: 'Lock-screen Magazine / Glance sponsored carousel' },
      { id: 'com.coloros.athena', note: 'Optional telemetry & promo agent (check battery behavior after disabling)' },
      { id: 'com.oppo.quicksearchbox', note: 'Global search sponsored app suggestions' },
    ],
    extraTips: [
      'Disable Settings → Additional settings → Get recommendations.',
      'Revoke App Market notification permissions if you keep it enabled.',
    ],
  },
  pixel: {
    title: 'Google Pixel / Stock Android',
    packages: [],
    extraTips: [
      'Reset or delete your Advertising ID in Settings → Security & privacy → Privacy → Ads.',
      'Disable personalized ad suggestions under Settings → Privacy → Ads → Ad privacy.',
    ],
  },
};

function buildAdbShellScript(
  config: AndroidBuildConfig,
  dnsHostname: string,
  oem: OemId
): string {
  const oemMeta = OEM_AD_PACKAGES[oem];
  const lines = [
    `#!/usr/bin/env bash`,
    `# NullGate OEM Ad-Debloat & Private DNS Setup Script`,
    `# Target OEM: ${oemMeta.title}`,
    `# Reversible: Every disabled package uses disable-user (never permanently uninstalled).`,
    ``,
    `set -euo pipefail`,
    ``,
    `echo "==> Checking connected Android device..."`,
    `adb devices`,
    ``,
    `echo "==> Configuring system-wide Private DNS (${dnsHostname})..."`,
    `adb shell settings put global private_dns_mode hostname`,
    `adb shell settings put global private_dns_specifier "${dnsHostname}"`,
    ``,
    `echo "==> Disabling Android ad personalization signals (where supported)..."`,
    `adb shell settings put secure limit_ad_tracking 1 || true`,
    ``,
  ];

  if (oemMeta.packages.length > 0) {
    lines.push(`echo "==> Disabling known OEM ad & telemetry packages (${oemMeta.title})..."`);
    for (const pkg of oemMeta.packages) {
      lines.push(`# ${pkg.note}`);
      lines.push(`adb shell pm disable-user --user 0 ${pkg.id} || echo "   Skipped (not installed): ${pkg.id}"`);
    }
    lines.push(``);
    lines.push(`# To undo any package change later, run:`);
    for (const pkg of oemMeta.packages) {
      lines.push(`# adb shell pm enable ${pkg.id}`);
    }
  } else {
    lines.push(`echo "==> Pixel / Stock Android has no built-in OEM ad daemons to disable."`);
  }

  lines.push(``);
  lines.push(`echo "==> Done! Verify Private DNS inside Settings -> Network & internet -> Private DNS."`);
  if (config.enableVpnDns) {
    lines.push(
      `# Note: If you run the NullGate VpnService APK simultaneously, set Private DNS to "off"`
    );
    lines.push(
      `# so Android sends DNS cleanly through the local sinkhole: adb shell settings put global private_dns_mode off`
    );
  }
  lines.push(``);
  lines.push(`# Additional manual checks for ${oemMeta.title}:`);
  for (const tip of oemMeta.extraTips) {
    lines.push(`# - ${tip}`);
  }

  return lines.join('\n');
}

function buildAdbPowerShellScript(
  config: AndroidBuildConfig,
  dnsHostname: string,
  oem: OemId
): string {
  const oemMeta = OEM_AD_PACKAGES[oem];
  const lines = [
    `# NullGate OEM Ad-Debloat & Private DNS Setup Script (Windows PowerShell)`,
    `# Target OEM: ${oemMeta.title}`,
    `# Reversible: Uses disable-user so packages can be restored with pm enable.`,
    ``,
    `$ErrorActionPreference = "Continue"`,
    ``,
    `Write-Host "==> Checking connected Android device..." -ForegroundColor Cyan`,
    `adb devices`,
    ``,
    `Write-Host "==> Configuring Private DNS (${dnsHostname})..." -ForegroundColor Cyan`,
    `adb shell settings put global private_dns_mode hostname`,
    `adb shell settings put global private_dns_specifier "${dnsHostname}"`,
    `adb shell settings put secure limit_ad_tracking 1`,
    ``,
  ];

  if (oemMeta.packages.length > 0) {
    lines.push(`Write-Host "==> Disabling OEM ad & telemetry packages..." -ForegroundColor Cyan`);
    for (const pkg of oemMeta.packages) {
      lines.push(`# ${pkg.note}`);
      lines.push(`adb shell pm disable-user --user 0 ${pkg.id}`);
    }
    lines.push(``);
    lines.push(`# Undo commands if needed:`);
    for (const pkg of oemMeta.packages) {
      lines.push(`# adb shell pm enable ${pkg.id}`);
    }
  } else {
    lines.push(`Write-Host "==> No OEM ad packages targeted for Pixel / Stock Android." -ForegroundColor Green`);
  }

  lines.push(``);
  if (config.enableVpnDns) {
    lines.push(
      `# Tip: When running NullGate's local VpnService APK, switch Private DNS to off so all DNS queries pass through the sinkhole.`
    );
    lines.push(`# adb shell settings put global private_dns_mode off`);
  }
  lines.push(`Write-Host "==> Completed." -ForegroundColor Green`);
  return lines.join('\n');
}

export function generateAndroidProject(
  state: NullGateState,
  activeDns: DnsProfile
): GeneratedProjectFile[] {
  const cfg = state.androidConfig;
  const safePkg = isValidPackageId(cfg.packageId) ? cfg.packageId.trim() : 'com.nullgate.blocker';
  const pkgPath = safePkg.replace(/\./g, '/');
  const safeName = cfg.appName.trim() || 'NullGate Blocker';
  const safeVersion = cfg.versionName.trim() || '1.0.0';
  const dnsHostname = getResolvedDnsHostname(activeDns, state.nextDnsId);
  const upstreamIp =
    cfg.upstreamDnsIp.trim() || DNS_UPSTREAM_IPS[activeDns.id] || '94.140.14.14';

  const { blockedDomains, allowedDomains, regexRules } = collectCompiledDomains(state);
  const enabledLists = state.blocklists.filter((b) => b.enabled);
  const enabledPopupRules = state.popupRules.filter((r) => r.enabled);

  const files: GeneratedProjectFile[] = [];

  // Gradle & Project setup
  files.push({
    path: 'settings.gradle.kts',
    category: 'Gradle',
    language: 'kotlin',
    summary: 'Root Gradle project name and repositories.',
    content: `pluginManagement {
    repositories {
        google()
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "${safeName.replace(/"/g, '')}"
include(":app")
`,
  });

  files.push({
    path: 'build.gradle.kts',
    category: 'Gradle',
    language: 'kotlin',
    summary: 'Top-level Android Gradle Plugin & Kotlin versions.',
    content: `plugins {
    id("com.android.application") version "8.7.2" apply false
    id("org.jetbrains.kotlin.android") version "2.0.21" apply false
}
`,
  });

  files.push({
    path: 'gradle.properties',
    category: 'Gradle',
    language: 'ini',
    summary: 'Standard AndroidX and Kotlin build flags.',
    content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
android.useAndroidX=true
kotlin.code.style=official
android.nonTransitiveRClass=true
`,
  });

  files.push({
    path: 'app/build.gradle.kts',
    category: 'Gradle',
    language: 'kotlin',
    summary: 'App module SDK targets, package ID, and lightweight dependencies.',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
}

android {
    namespace = "${safePkg}"
    compileSdk = 35

    defaultConfig {
        applicationId = "${safePkg}"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "${safeVersion}"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }
}

dependencies {
    implementation("androidx.core:core-ktx:1.15.0")
    implementation("androidx.appcompat:appcompat:1.7.0")
}
`,
  });

  // Manifest & XML resources
  const manifestServices: string[] = [];
  if (cfg.enableVpnDns) {
    manifestServices.push(`        <service
            android:name=".NullGateVpnService"
            android:exported="false"
            android:foregroundServiceType="specialUse"
            android:permission="android.permission.BIND_VPN_SERVICE">
            <intent-filter>
                <action android:name="android.net.VpnService" />
            </intent-filter>
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="Local DNS ad and tracker sinkhole VPN" />
        </service>`);
  }

  if (cfg.enableAutoSkip) {
    manifestServices.push(`        <service
            android:name=".PopupAutoSkipService"
            android:exported="false"
            android:label="@string/autoskip_service_label"
            android:permission="android.permission.BIND_ACCESSIBILITY_SERVICE">
            <intent-filter>
                <action android:name="android.accessibilityservice.AccessibilityService" />
            </intent-filter>
            <meta-data
                android:name="android.accessibilityservice"
                android:resource="@xml/accessibility_service_config" />
        </service>`);
  }

  if (cfg.startOnBoot && cfg.enableVpnDns) {
    manifestServices.push(`        <receiver
            android:name=".BootReceiver"
            android:enabled="true"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>`);
  }

  files.push({
    path: 'app/src/main/AndroidManifest.xml',
    category: 'Manifest & XML',
    language: 'xml',
    summary: 'Declares VpnService, AccessibilityService, foreground service, and boot permissions.',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />${
      cfg.startOnBoot
        ? `\n    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />`
        : ''
    }

    <application
        android:allowBackup="true"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.NullGate">

        <activity
            android:name=".MainActivity"
            android:exported="true">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

${manifestServices.join('\n\n')}

    </application>
</manifest>
`,
  });

  files.push({
    path: 'app/src/main/res/values/strings.xml',
    category: 'Manifest & XML',
    language: 'xml',
    summary: 'App name and Accessibility service descriptions.',
    content: `<resources>
    <string name="app_name">${escapeXml(safeName)}</string>
    <string name="autoskip_service_label">${escapeXml(safeName)} Popup Auto-Skip</string>
    <string name="autoskip_service_desc">Detects ad Skip/Close buttons using local NullGate rules while refusing deceptive Install or Buy prompts.</string>
</resources>
`,
  });

  files.push({
    path: 'app/src/main/res/values/themes.xml',
    category: 'Manifest & XML',
    language: 'xml',
    summary: 'Dark slate Material base theme matching NullGate.',
    content: `<resources>
    <style name="Theme.NullGate" parent="Theme.AppCompat.NoActionBar">
        <item name="android:windowBackground">#0F172A</item>
        <item name="android:statusBarColor">#0F172A</item>
        <item name="android:navigationBarColor">#0F172A</item>
    </style>
</resources>
`,
  });

  if (cfg.enableAutoSkip) {
    files.push({
      path: 'app/src/main/res/xml/accessibility_service_config.xml',
      category: 'Manifest & XML',
      language: 'xml',
      summary: 'Configures window content inspection for guarded popup auto-dismissing.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<accessibility-service xmlns:android="http://schemas.android.com/apk/res/android"
    android:accessibilityEventTypes="typeWindowStateChanged|typeWindowContentChanged"
    android:accessibilityFeedbackType="feedbackGeneric"
    android:accessibilityFlags="flagReportViewIds|flagRetrieveInteractiveWindows"
    android:canRetrieveWindowContent="true"
    android:description="@string/autoskip_service_desc"
    android:notificationTimeout="120" />
`,
    });
  }

  // MainActivity.kt
  files.push({
    path: `app/src/main/java/${pkgPath}/MainActivity.kt`,
    category: 'Kotlin',
    language: 'kotlin',
    summary: 'Lightweight control screen for toggling local VPN DNS blocking and Accessibility auto-skip.',
    content: `package ${safePkg}

import android.app.Activity
import android.content.Intent
import android.graphics.Color
import android.graphics.Typeface
import android.net.VpnService
import android.os.Bundle
import android.provider.Settings
import android.view.Gravity
import android.widget.Button
import android.widget.LinearLayout
import android.widget.TextView
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity

class MainActivity : AppCompatActivity() {

    private lateinit var statusView: TextView
    private var vpnRunning = false

    private val vpnPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            startSinkholeService()
        } else {
            statusView.text = "VPN permission denied."
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        val blockedCount = runCatching {
            assets.open("blocklist.txt").bufferedReader().useLines { lines ->
                lines.count { it.isNotBlank() && !it.startsWith("#") }
            }
        }.getOrDefault(0)

        val pad = (24 * resources.displayMetrics.density).toInt()
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Color.parseColor("#0F172A"))
            setPadding(pad, pad * 2, pad, pad)
        }

        val title = TextView(this).apply {
            text = "${safeName.replace(/"/g, '\\"')}"
            setTextColor(Color.parseColor("#F1F5F9"))
            textSize = 26f
            typeface = Typeface.DEFAULT_BOLD
        }

        val meta = TextView(this).apply {
            text = "DNS Sinkhole · $blockedCount domains baked · Upstream ${upstreamIp}"
            setTextColor(Color.parseColor("#94A3B8"))
            textSize = 13f
            setPadding(0, 12, 0, 36)
        }

        statusView = TextView(this).apply {
            text = "Ready to protect this device."
            setTextColor(Color.parseColor("#22C55E"))
            textSize = 14f
            setPadding(0, 0, 0, 28)
        }

        root.addView(title)
        root.addView(meta)
        root.addView(statusView)

        ${
          cfg.enableVpnDns
            ? `val vpnBtn = Button(this).apply {
            text = "Start DNS Ad Blocker"
            setBackgroundColor(Color.parseColor("#16A34A"))
            setTextColor(Color.WHITE)
            setPadding(24, 28, 24, 28)
            setOnClickListener {
                if (!vpnRunning) {
                    val prep = VpnService.prepare(this@MainActivity)
                    if (prep != null) {
                        vpnPermissionLauncher.launch(prep)
                    } else {
                        startSinkholeService()
                    }
                    text = "Stop DNS Ad Blocker"
                } else {
                    stopService(Intent(this@MainActivity, NullGateVpnService::class.java))
                    vpnRunning = false
                    statusView.text = "DNS sinkhole stopped."
                    text = "Start DNS Ad Blocker"
                }
            }
        }
        root.addView(vpnBtn)`
            : ''
        }

        ${
          cfg.enableAutoSkip
            ? `val accBtn = Button(this).apply {
            text = "Open Accessibility Settings"
            setBackgroundColor(Color.parseColor("#1E293B"))
            setTextColor(Color.parseColor("#E2E8F0"))
            setPadding(24, 28, 24, 28)
            val lp = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.MATCH_PARENT,
                LinearLayout.LayoutParams.WRAP_CONTENT
            ).apply { topMargin = 28 }
            layoutParams = lp
            setOnClickListener {
                startActivity(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS))
            }
        }
        root.addView(accBtn)`
            : ''
        }

        val footer = TextView(this).apply {
            text = "Tip: Turn off Android Private DNS while local VpnService is running so all UDP/53 queries hit this sinkhole."
            setTextColor(Color.parseColor("#64748B"))
            textSize = 12f
            gravity = Gravity.START
            setPadding(0, 48, 0, 0)
        }
        root.addView(footer)

        setContentView(root)
    }

    private fun startSinkholeService() {
        ${
          cfg.enableVpnDns
            ? `val intent = Intent(this, NullGateVpnService::class.java)
        startForegroundService(intent)
        vpnRunning = true
        statusView.text = "Blocking ads locally via VpnService."`
            : `statusView.text = "VpnService module disabled in project config."`
        }
    }
}
`,
  });

  // NullGateVpnService.kt
  if (cfg.enableVpnDns) {
    files.push({
      path: `app/src/main/java/${pkgPath}/NullGateVpnService.kt`,
      category: 'Kotlin',
      language: 'kotlin',
      summary: 'Real rootless Android VpnService local UDP/53 DNS sinkhole with NXDOMAIN synthesis.',
      content: `package ${safePkg}

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Intent
import android.net.VpnService
import android.os.Build
import android.os.ParcelFileDescriptor
import android.util.Log
import java.io.FileInputStream
import java.io.FileOutputStream
import java.net.DatagramPacket
import java.net.DatagramSocket
import java.net.InetAddress
import java.nio.ByteBuffer
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

class NullGateVpnService : VpnService() {

    private val running = AtomicBoolean(false)
    private var vpnInterface: ParcelFileDescriptor? = null
    private val pool = Executors.newCachedThreadPool()

    private val blocklist = HashSet<String>()
    private val allowlist = HashSet<String>()
    private val upstreamDns = "${upstreamIp}"

    override fun onCreate() {
        super.onCreate()
        loadRules()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        startForegroundNotification()
        if (running.compareAndSet(false, true)) {
            startTunnel()
        }
        return START_STICKY
    }

    override fun onDestroy() {
        running.set(false)
        runCatching { vpnInterface?.close() }
        vpnInterface = null
        pool.shutdownNow()
        super.onDestroy()
    }

    private fun loadRules() {
        blocklist.clear()
        allowlist.clear()
        runCatching {
            assets.open("blocklist.txt").bufferedReader().useLines { lines ->
                lines.map { it.trim().lowercase() }
                    .filter { it.isNotEmpty() && !it.startsWith("#") }
                    .forEach { blocklist.add(it.removePrefix("*.")) }
            }
        }
        runCatching {
            assets.open("allowlist.txt").bufferedReader().useLines { lines ->
                lines.map { it.trim().lowercase() }
                    .filter { it.isNotEmpty() && !it.startsWith("#") }
                    .forEach { allowlist.add(it.removePrefix("*.")) }
            }
        }
        Log.i("NullGateVPN", "Loaded \${blocklist.size} blocked / \${allowlist.size} allowed domains")
    }

    private fun isBlocked(host: String): Boolean {
        val h = host.lowercase().trimEnd('.')
        var candidate = h
        while (candidate.contains('.')) {
            if (allowlist.contains(candidate)) return false
            candidate = candidate.substringAfter('.')
        }
        candidate = h
        while (candidate.contains('.')) {
            if (blocklist.contains(candidate)) return true
            candidate = candidate.substringAfter('.')
        }
        return false
    }

    private fun startForegroundNotification() {
        val channelId = "nullgate_vpn_channel"
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                channelId,
                "NullGate DNS Protection",
                NotificationManager.IMPORTANCE_LOW
            )
            getSystemService(NotificationManager::class.java).createNotificationChannel(channel)
        }
        val notif = Notification.Builder(this, channelId)
            .setContentTitle("${safeName.replace(/"/g, '\\"')}")
            .setContentText("Filtering DNS locally (\${blocklist.size} rules)")
            .setSmallIcon(android.R.drawable.ic_lock_lock)
            .setOngoing(true)
            .build()
        startForeground(101, notif)
    }

    private fun startTunnel() {
        val builder = Builder()
            .setSession("NullGateDNS")
            .addAddress("10.111.222.1", 32)
            .addDnsServer("10.111.222.2")
            .addRoute("10.111.222.2", 32)

        vpnInterface = builder.establish() ?: return
        val fd = vpnInterface!!.fileDescriptor

        pool.execute {
            val input = FileInputStream(fd)
            val output = FileOutputStream(fd)
            val buffer = ByteArray(32767)

            while (running.get()) {
                val len = runCatching { input.read(buffer) }.getOrDefault(-1)
                if (len <= 0) continue

                val packet = buffer.copyOf(len)
                // Only handle IPv4 UDP port 53 DNS packets routed to virtual DNS server
                if ((packet[0].toInt() shr 4) != 4) continue
                val ihl = (packet[0].toInt() and 0x0F) * 4
                if (packet.size < ihl + 8 || packet[9].toInt() != 17) continue

                val dstPort = ((packet[ihl + 2].toInt() and 0xFF) shl 8) or (packet[ihl + 3].toInt() and 0xFF)
                if (dstPort != 53) continue

                val dnsOffset = ihl + 8
                val dnsPayload = packet.copyOfRange(dnsOffset, packet.size)
                val qname = parseDnsQname(dnsPayload)

                pool.execute {
                    val replyDns = if (qname != null && isBlocked(qname)) {
                        buildNxDomainResponse(dnsPayload)
                    } else {
                        forwardUpstream(dnsPayload)
                    } ?: return@execute

                    val replyPacket = buildIpv4UdpResponse(packet, ihl, replyDns)
                    synchronized(output) {
                        runCatching { output.write(replyPacket) }
                    }
                }
            }
        }
    }

    private fun parseDnsQname(dns: ByteArray): String? {
        if (dns.size < 13) return null
        val labels = ArrayList<String>()
        var idx = 12
        while (idx < dns.size) {
            val length = dns[idx].toInt() and 0xFF
            if (length == 0) break
            if (length > 63 || idx + 1 + length > dns.size) return null
            labels.add(String(dns, idx + 1, length, Charsets.US_ASCII))
            idx += 1 + length
        }
        return if (labels.isEmpty()) null else labels.joinToString(".")
    }

    private fun buildNxDomainResponse(query: ByteArray): ByteArray {
        val resp = query.copyOf()
        // QR = 1, RD preserved, RA = 1, RCODE = 3 (NXDOMAIN)
        resp[2] = ((query[2].toInt() and 0x01) or 0x80).toByte()
        resp[3] = 0x83.toByte()
        // Zero answer/authority/additional counts
        resp[6] = 0; resp[7] = 0; resp[8] = 0; resp[9] = 0; resp[10] = 0; resp[11] = 0
        return resp
    }

    private fun forwardUpstream(query: ByteArray): ByteArray? {
        return runCatching {
            DatagramSocket().use { socket ->
                protect(socket)
                socket.soTimeout = 3000
                val addr = InetAddress.getByName(upstreamDns)
                socket.send(DatagramPacket(query, query.size, addr, 53))
                val respBuf = ByteArray(4096)
                val recv = DatagramPacket(respBuf, respBuf.size)
                socket.receive(recv)
                respBuf.copyOf(recv.length)
            }
        }.getOrNull()
    }

    private fun buildIpv4UdpResponse(req: ByteArray, ihl: Int, dnsResp: ByteArray): ByteArray {
        val totalLen = 20 + 8 + dnsResp.size
        val out = ByteBuffer.allocate(totalLen)

        // IPv4 Header (swap src & dst IPs)
        out.put(0x45.toByte())
        out.put(0)
        out.putShort(totalLen.toShort())
        out.putShort(0)
        out.putShort(0x4000.toShort())
        out.put(64)
        out.put(17) // UDP
        out.putShort(0) // checksum slot
        out.put(req, 16, 4) // new src = old dst
        out.put(req, 12, 4) // new dst = old src

        // UDP Header (swap src & dst ports)
        out.put(req[ihl + 2]); out.put(req[ihl + 3])
        out.put(req[ihl]); out.put(req[ihl + 1])
        out.putShort((8 + dnsResp.size).toShort())
        out.putShort(0) // UDP checksum optional on IPv4
        out.put(dnsResp)

        val arr = out.array()
        // Compute IPv4 header checksum
        var sum = 0
        for (i in 0 until 20 step 2) {
            val word = ((arr[i].toInt() and 0xFF) shl 8) or (arr[i + 1].toInt() and 0xFF)
            sum += word
        }
        while ((sum shr 16) != 0) sum = (sum and 0xFFFF) + (sum shr 16)
        val csum = sum.inv() and 0xFFFF
        arr[10] = (csum shr 8).toByte()
        arr[11] = (csum and 0xFF).toByte()
        return arr
    }
}
`,
    });
  }

  // PopupAutoSkipService.kt
  if (cfg.enableAutoSkip) {
    files.push({
      path: `app/src/main/java/${pkgPath}/PopupAutoSkipService.kt`,
      category: 'Kotlin',
      language: 'kotlin',
      summary: 'Guarded AccessibilityService matching live popup dismiss patterns and blocking ad traps.',
      content: `package ${safePkg}

import android.accessibilityservice.AccessibilityService
import android.os.Handler
import android.os.Looper
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import org.json.JSONObject

class PopupAutoSkipService : AccessibilityService() {

    private data class SkipRule(
        val matchText: String,
        val matchMode: String,
        val delayMs: Long
    )

    private val handler = Handler(Looper.getMainLooper())
    private val rules = ArrayList<SkipRule>()
    private val exclusions = ArrayList<String>()
    private var lastClickAt = 0L

    override fun onServiceConnected() {
        super.onServiceConnected()
        loadAutoSkipConfig()
    }

    private fun loadAutoSkipConfig() {
        rules.clear()
        exclusions.clear()
        runCatching {
            val json = assets.open("autoskip_rules.json").bufferedReader().use { it.readText() }
            val root = JSONObject(json)
            val guardArr = root.optJSONArray("safetyExclusions")
            if (guardArr != null) {
                for (i in 0 until guardArr.length()) {
                    exclusions.add(guardArr.getString(i).lowercase())
                }
            }
            val rulesArr = root.optJSONArray("rules")
            if (rulesArr != null) {
                for (i in 0 until rulesArr.length()) {
                    val obj = rulesArr.getJSONObject(i)
                    if (!obj.optBoolean("enabled", true)) continue
                    rules.add(
                        SkipRule(
                            matchText = obj.getString("matchText"),
                            matchMode = obj.optString("matchMode", "contains"),
                            delayMs = obj.optLong("delayMs", 250L)
                        )
                    )
                }
            }
        }
    }

    override fun onAccessibilityEvent(event: AccessibilityEvent?) {
        val root = rootInActiveWindow ?: return
        val now = System.currentTimeMillis()
        if (now - lastClickAt < 750L) return
        scanNode(root)
    }

    private fun scanNode(node: AccessibilityNodeInfo) {
        val label = listOfNotNull(node.text?.toString(), node.contentDescription?.toString())
            .firstOrNull { it.isNotBlank() }
            ?.trim()

        if (!label.isNullOrEmpty() && node.isClickable) {
            val lower = label.lowercase()
            if (exclusions.none { lower.contains(it) }) {
                val hit = rules.firstOrNull { rule ->
                    when (rule.matchMode) {
                        "exact" -> lower == rule.matchText.lowercase()
                        "regex" -> runCatching { Regex(rule.matchText, RegexOption.IGNORE_CASE).containsMatchIn(label) }.getOrDefault(false)
                        else -> lower.contains(rule.matchText.lowercase())
                    }
                }
                if (hit != null) {
                    lastClickAt = System.currentTimeMillis()
                    handler.postDelayed({
                        runCatching { node.performAction(AccessibilityNodeInfo.ACTION_CLICK) }
                    }, hit.delayMs)
                    return
                }
            }
        }

        for (i in 0 until node.childCount) {
            val child = node.getChild(i) ?: continue
            scanNode(child)
        }
    }

    override fun onInterrupt() {
        handler.removeCallbacksAndMessages(null)
    }
}
`,
    });
  }

  // Optional BootReceiver.kt
  if (cfg.startOnBoot && cfg.enableVpnDns) {
    files.push({
      path: `app/src/main/java/${pkgPath}/BootReceiver.kt`,
      category: 'Kotlin',
      language: 'kotlin',
      summary: 'Restarts local DNS sinkhole after device reboot once VPN permission is granted.',
      content: `package ${safePkg}

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.VpnService

class BootReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action == Intent.ACTION_BOOT_COMPLETED) {
            if (VpnService.prepare(context) == null) {
                val serviceIntent = Intent(context, NullGateVpnService::class.java)
                context.startForegroundService(serviceIntent)
            }
        }
    }
}
`,
    });
  }

  // Baked Live Assets
  files.push({
    path: 'app/src/main/assets/blocklist.txt',
    category: 'Baked Assets',
    language: 'text',
    summary: `Live compiled blocked domains (${blockedDomains.length} baked signatures + upstream references).`,
    content: [
      `# Compiled by NullGate`,
      `# Posture: ${state.aggressionPreset}`,
      `# Active Private DNS: ${dnsHostname}`,
      `# Enabled Lists: ${enabledLists.map((l) => l.name).join(', ') || 'None'}`,
      ...(regexRules.length > 0 ? [`# Note: Regex custom rules skipped by plain domain asset: ${regexRules.join(' , ')}`] : []),
      ``,
      ...blockedDomains,
    ].join('\n'),
  });

  files.push({
    path: 'app/src/main/assets/allowlist.txt',
    category: 'Baked Assets',
    language: 'text',
    summary: `Live compiled allowlist overrides (${allowedDomains.length} domains).`,
    content: [
      `# NullGate Allowlist Overrides`,
      ``,
      ...allowedDomains,
    ].join('\n'),
  });

  files.push({
    path: 'app/src/main/assets/autoskip_rules.json',
    category: 'Baked Assets',
    language: 'json',
    summary: `Live popup auto-skip patterns (${enabledPopupRules.length}) and safety guards (${state.safetyExclusions.length}).`,
    content: JSON.stringify(
      {
        schema: 'nullgate-autoskip-v1',
        safetyExclusions: state.safetyExclusions,
        rules: enabledPopupRules,
      },
      null,
      2
    ),
  });

  files.push({
    path: 'app/src/main/assets/nullgate_config.json',
    category: 'Baked Assets',
    language: 'json',
    summary: 'Resolved DNS profile, upstream IP, and selected OEM metadata.',
    content: JSON.stringify(
      {
        appName: safeName,
        packageId: safePkg,
        versionName: safeVersion,
        privateDnsHostname: dnsHostname,
        upstreamDnsIp: upstreamIp,
        posture: state.aggressionPreset,
        selectedOem: cfg.selectedOem,
        upstreamBlocklistUrls: enabledLists.filter((l) => l.verifiedUpstream).map((l) => l.url),
      },
      null,
      2
    ),
  });

  // ADB Scripts
  files.push({
    path: 'adb/debloat-oem-ads.sh',
    category: 'ADB Scripts',
    language: 'bash',
    summary: `macOS / Linux script for ${OEM_AD_PACKAGES[cfg.selectedOem].title} + Private DNS setter.`,
    content: buildAdbShellScript(cfg, dnsHostname, cfg.selectedOem),
  });

  files.push({
    path: 'adb/debloat-oem-ads.ps1',
    category: 'ADB Scripts',
    language: 'powershell',
    summary: `Windows PowerShell script for ${OEM_AD_PACKAGES[cfg.selectedOem].title} + Private DNS setter.`,
    content: buildAdbPowerShellScript(cfg, dnsHostname, cfg.selectedOem),
  });

  // README / Build Guide
  files.push({
    path: 'README.md',
    category: 'Guide',
    language: 'markdown',
    summary: 'Step-by-step instructions to compile and sideload the APK from Android Studio.',
    content: `# ${safeName} — Android Studio Project

Generated by NullGate with your live DNS settings, blocklists, allowlist overrides, popup auto-skip rules, and OEM ADB helper scripts baked straight in.

## 1. Build & Sideload APK in Android Studio
1. Extract this ZIP archive to a folder on your computer.
2. Open **Android Studio** -> **Open** -> select the extracted folder.
3. Wait for Gradle Sync to finish downloading Android SDK 35 & Kotlin 2.0 dependencies.
4. Click **Build** -> **Build Bundle(s) / APK(s)** -> **Build APK(s)**.
5. Copy \`app/build/outputs/apk/debug/app-debug.apk\` to your Android phone and tap it to install (allow "Install unknown apps" when prompted).

## 2. Enable Protection on Your Phone
- **Local DNS Sinkhole (\`VpnService\`)**: Open **${safeName}** and tap **Start DNS Ad Blocker**, then accept the Android VPN prompt. Remember to set Android **Private DNS** to **Off** while using local \`VpnService\`, OR skip the VPN app and run the ADB Private DNS script below instead.
- **Popup Auto-Skip (\`AccessibilityService\`)**: Tap **Open Accessibility Settings** inside the app and toggle **${safeName} Popup Auto-Skip** on. Your safety exclusion words (${state.safetyExclusions.slice(0, 5).join(', ')}) prevent accidental clicks on Install/Buy buttons.

## 3. Optional: Kill OEM System Ads via ADB
Connect your phone with USB Debugging enabled, then run:
- macOS / Linux: \`chmod +x adb/debloat-oem-ads.sh && ./adb/debloat-oem-ads.sh\`
- Windows PowerShell: \`powershell -ExecutionPolicy Bypass -File adb\\debloat-oem-ads.ps1\`

Every disabled package uses \`pm disable-user --user 0\`, so you can restore anything immediately using the commented \`adb shell pm enable ...\` commands inside the script.

## Included Upstream Blocklist URLs
${enabledLists.filter((l) => l.verifiedUpstream).map((l) => `- ${l.name}: ${l.url}`).join('\n') || '- None enabled'}
`,
  });

  return files;
}
