import type { Strings } from './tr';

/** English UI strings; same shape as `tr` (the type checker enforces completeness). */
export const en: Strings = {
  appName: 'Sentinel VPN',
  tabs: {
    home: 'Home',
    servers: 'Servers',
    protection: 'Protection',
    settings: 'Settings',
  },
  phase: {
    notConfigured: 'No server set up',
    disconnected: 'Not connected',
    permissionRequired: 'VPN permission needed',
    connecting: 'Connecting…',
    connected: 'Tunnel active',
    verified: 'Connected and verified',
    reconnecting: 'Connection not verified',
    disconnecting: 'Disconnecting…',
    failed: 'Connection failed',
  },
  phaseDetail: {
    notConfigured: 'There is no server profile yet. Add your own WireGuard server in the Servers tab.',
    disconnected:
      'Your traffic is not going through the VPN right now. If "Block connections without VPN" is on in system settings, you stay offline until you connect.',
    permissionRequired: 'The tunnel cannot start until the system grants VPN permission. Tap Connect and approve it.',
    connecting: 'Waiting for the handshake with the server. Traffic may not be protected yet.',
    connected:
      'The tunnel is up and has a recent handshake with the server. The in-tunnel check has not finished yet.',
    verified: 'The tunnel is up, the handshake is recent, and the server confirmed your traffic arrives through the tunnel.',
    reconnecting:
      'The tunnel is up, but reaching the server cannot be confirmed right now (the handshake is old or the check got no answer). The network may have changed or the server is not responding.',
    disconnecting: 'Closing the tunnel.',
    failed: 'The tunnel could not be set up. Details below.',
  },
  actions: {
    connect: 'Connect',
    disconnect: 'Disconnect',
    cancel: 'Cancel',
    close: 'Close',
    retry: 'Try again',
    copy: 'Copy',
    copied: 'Copied',
    delete: 'Delete',
    save: 'Save',
    continue: 'Continue',
    accept: 'Got it, continue',
    runCheck: 'Verify now',
    openVpnSettings: 'Open system VPN settings',
    addServer: 'Add server',
    importProvisioning: 'Import server details',
    scanQr: 'Scan QR code',
  },
  errors: {
    PERMISSION_DENIED: 'VPN permission was not granted. You need to approve the system prompt to connect.',
    NOT_AUTHORIZED: 'This app has no VPN permission, or another VPN app took it over. Try connecting again.',
    PROFILE_NOT_FOUND: 'The selected server profile was not found. Check the Servers tab.',
    PROFILE_INCOMPLETE: 'This profile is not finished. Import the server details first.',
    INVALID_CONFIG: 'The server configuration is invalid. Get fresh details from the server and import them again.',
    KEY_STORE_ERROR: 'The encrypted key on this device could not be read. You may need to delete and recreate the profile.',
    DNS_RESOLUTION_FAILURE: 'The server address could not be resolved. Check your internet connection and the server name.',
    TUNNEL_START_FAILED: 'The tunnel could not start. Try again; if it keeps failing, restart the device.',
    TUNNEL_STOPPED_EXTERNALLY:
      'The tunnel was closed outside the app (by the system, another VPN app, or a revoked permission).',
    NETWORK_UNAVAILABLE: 'No internet connection.',
    PROBE_UNREACHABLE:
      'The in-tunnel check point could not be reached. The server may be down or traffic is not going through the tunnel.',
    PROBE_MISMATCH: 'The check answer did not match the expected tunnel address. Do not trust this connection.',
    PROBE_NOT_CONFIGURED: 'This server does not offer an in-tunnel check point.',
    NATIVE_UNAVAILABLE: 'The VPN component is missing on this platform (unsupported platform or broken build).',
    SCAN_CANCELLED: 'QR scan cancelled.',
    CAMERA_PERMISSION_DENIED: 'Camera permission was not granted. Allow it to scan, or paste the details instead.',
    CAMERA_UNAVAILABLE: 'The camera could not be opened. You can paste the details instead.',
    INVITE_INVALID: 'This is not a Sentinel invite QR code, or it is damaged.',
    ENROLL_REJECTED:
      'The server did not accept the invite: it was used, expired or cancelled. Create a new invite on the server.',
    ENROLL_UNREACHABLE:
      'The server’s enrollment service could not be reached. Check your internet connection; if "Block connections without VPN" is on and the tunnel is down, connect first or turn that setting off temporarily.',
    ENROLL_PIN_MISMATCH:
      'The server you reached is not the one in the invite (identity mismatch). Someone on this network may be interfering; nothing was saved.',
    ENROLL_MISMATCH: 'The details the server sent do not belong to the invited server; nothing was saved.',
    UNKNOWN: 'An unexpected error occurred.',
  },
  provisioningIssues: {
    TOO_LARGE: 'The text is too long; it does not look like Sentinel server details.',
    NOT_JSON: 'The text is not valid server details (JSON).',
    UNSUPPORTED_VERSION: 'Unsupported server details version.',
    BAD_ENDPOINT: 'The server address (endpoint) is invalid.',
    BAD_SERVER_KEY: 'The server public key is invalid.',
    BAD_CLIENT_KEY: 'The client public key is invalid.',
    CLIENT_KEY_MISMATCH:
      'These details were made for another device or profile. Generate them again with this profile’s public key.',
    BAD_ADDRESSES: 'Tunnel addresses are invalid (must be one IPv4 /32 and one IPv6 /128).',
    BAD_DNS: 'DNS servers are invalid.',
    BAD_MTU: 'Invalid MTU (1280–1420).',
    BAD_KEEPALIVE: 'Invalid keepalive (0–120).',
    BAD_PROBE: 'The check point can only be a private (in-tunnel) IPv4 address.',
    BAD_AWG: 'Blocking-resistant mode (AmneziaWG) parameters are invalid.',
    BAD_ALT_PORTS: 'Alternate ports are invalid (at most 3, unique, different from the main port).',
  },
  home: {
    selectedServer: 'Server',
    noServer: 'No server',
    unavailable: 'The VPN component could not be loaded',
    protectionLink: 'Protection details',
    tapToConnect: 'Tap to turn protection on',
    tapToDisconnect: 'Tap to disconnect',
    tapToCancel: 'Tap to cancel',
    proofTitle: 'Live proof',
    proofHint: 'Every value is measured right now; nothing is estimated.',
    proofTunnel: 'Tunnel',
    proofHandshake: 'Handshake',
    proofProbe: 'Verification',
    on: 'On',
    off: 'Off',
    waiting: 'Waiting',
    passed: 'Passed',
    failed: 'Failed',
    notOffered: 'None',
    session: 'Session time',
    latency: 'Measured latency',
    ownServer: 'Your server',
    manageServers: 'Manage servers',
    addServerHint: 'Sentinel never shows a fake server list. Start by adding your own WireGuard server.',
  },
  servers: {
    title: 'Servers',
    subtitle: 'Only real servers you added',
    empty: 'No servers yet. Sentinel never shows a fake server list; start by adding your own WireGuard server.',
    draft: 'Setup pending',
    ready: 'Ready',
    active: 'Active',
    nameLabel: 'Profile name',
    namePlaceholder: 'e.g. Frankfurt test',
    defaultName: 'Server',
    step1Title: '1. Device key created',
    step1Body:
      'The private key was generated on this device and never leaves it. Give the PUBLIC key below to the server administrator:',
    step2Title: '2. Run the command on the server',
    step3Title: '3. Scan the QR code shown by the server',
    step3Body: 'The server command prints a QR code. If you cannot scan it, paste the text below instead.',
    orPaste: 'or paste the text',
    pastePlaceholder: '{"v":1,"endpoint":"…"}',
    ipv6Yes: 'IPv6 goes to the internet through the tunnel',
    ipv6No: 'IPv6 is captured by the tunnel and blocked (server has no IPv6 egress)',
    deleteConfirm: 'Delete this profile and its key on this device? This cannot be undone.',
    cannotDeleteActive: 'The active tunnel’s profile cannot be deleted. Disconnect first.',
    update: 'Update',
    cannotUpdateActive: 'The active tunnel’s profile cannot be updated. Disconnect first.',
    updateHint:
      'Run the same command on the server again and scan the new QR code. Your key stays the same; only the server details are refreshed.',
    stealthTitle: 'Blocking-resistant mode',
    stealthBody:
      'On networks that block VPNs, tries to connect by making your traffic look like ordinary UDP traffic (AmneziaWG). Makes blocking harder; it is not a guarantee.',
    stealthAuto: 'Automatic',
    stealthAlways: 'Always',
    stealthAutoHint: 'Plain WireGuard is tried first; if it gets no answer, the app switches automatically.',
    stealthAlwaysHint: 'The disguised connection is used directly. The change applies on the next connection.',
    guideLink: 'How do I set up my own server?',
    inviteTitle: 'Add with an invite (recommended)',
    inviteBody:
      'Run "sentinel-peer invite" on the server and scan the QR code it shows. The device key is generated on this phone; only the public key is sent to the server.',
    scanInvite: 'Scan invite QR code',
    enrolling: 'Registering with the server…',
    manualTitle: 'Set up manually (SSH)',
    notAnInvite:
      'This QR is not an invite but a profile’s server details. Scan it in step 3 of that profile, or create an invite on the server with "sentinel-peer invite".',
  },
  guide: {
    title: 'Set up your own server',
    subtitle: 'About 10 minutes, once',
    intro:
      'Sentinel connects to a server you control. You need a small Linux server (VPS) with a public IP address. Sentinel’s setup script turns it into a hardened WireGuard server.',
    steps: [
      {
        title: 'Rent a small server',
        body: 'Any provider works. Choose Ubuntu 24.04 LTS, 1 vCPU and 1 GB RAM are enough. Pick a location close to you for speed.',
      },
      {
        title: 'Run the setup script',
        body: 'Connect to the server with SSH and run the commands below. The script installs WireGuard, a firewall and a private DNS resolver, and keeps no traffic or DNS logs.',
      },
      {
        title: 'Add this phone',
        body: 'In the Servers tab, create a profile. The app shows a command containing only your public key; run it on the server.',
      },
      {
        title: 'Scan the QR code',
        body: 'The server prints a QR code. Scan it in the app and tap Connect. The app tells you only what it can verify.',
      },
    ],
    commandsTitle: 'Commands for the server',
    commandsNote:
      'Replace vpn.example.com with your server’s domain name or public IP. Review a script before running it as root: the bundle is plain text, and its SHA-256 is checked before you unpack it.',
    safetyTitle: 'Before you start',
    safety:
      'Whoever runs the server can see which addresses your traffic goes to (not the content of HTTPS). That is why this app works best with a server you run yourself.',
  },
  protection: {
    title: 'Protection & Verification',
    subtitle: 'Everything measured, as it is',
    sectionProof: 'Connection proof',
    sectionNetwork: 'Network & DNS',
    sectionTech: 'Technical details',
    intro: 'Only measured values are shown here. Anything that cannot be verified is clearly marked “not verified”.',
    tunnel: 'System tunnel',
    handshake: 'Last handshake',
    probe: 'In-tunnel verification',
    serverEgress: 'Egress IP reported by the server',
    rtt: 'Tunnel latency (measured)',
    traffic: 'Tunnel traffic (this session)',
    ipv6: 'IPv6 behaviour',
    dns: 'DNS servers',
    alwaysOn: 'Always-on VPN (system)',
    lockdown: 'Block connections without VPN (system)',
    backend: 'WireGuard version',
    transport: 'Connection method',
    notVerified: 'Not verified',
    pass: 'Passed',
    fail: 'Failed',
    unknown: 'Unknown',
    on: 'On',
    off: 'Off',
    never: 'Not yet',
    secondsAgo: (s: number) => `${s} s ago`,
    minutesAgo: (m: number) => `${m} min ago`,
    killSwitchTitle: 'An honest note about the kill switch',
    killSwitchAndroid:
      'On Android, the only reliable way to block traffic when the tunnel drops is the system’s “Always-on VPN” and “Block connections without VPN” options. The app cannot turn them on itself; use the button below to open the settings.',
    killSwitchIos:
      'On iOS, what happens when the tunnel drops is managed by the system and has not yet been verified on a real device for this app.',
    egressNote:
      'Note: the egress IP is the value reported by the server itself. An independent outside measurement point will come in a later version.',
    notConnected: 'Connect first to verify.',
  },
  settings: {
    title: 'Settings',
    privacy: 'Privacy summary',
    privacyReview: 'Show the privacy summary again',
    noTelemetryTitle: 'No tracking',
    dataLocationTitle: 'Keys stay on this device',
    version: 'Version',
    noTelemetry: 'This app contains no advertising, analytics or crash-reporting SDK. No usage data is sent.',
    dataLocation: 'Profiles and encrypted keys are stored only on this device and are excluded from system backups.',
    sectionAbout: 'About',
    licenses: 'Open-source licences',
    privacyPolicy: 'Privacy policy',
    serverGuide: 'Server setup guide',
  },
  licenses: {
    title: 'Open-source licences',
    subtitle: 'Sentinel is built on these projects',
    intro: 'Tap a component to read its full licence text.',
    usedFor: 'Used for',
  },
  privacyPolicy: {
    title: 'Privacy policy',
    subtitle: 'Short, and true',
  },
  onboarding: {
    title: 'Before you start',
    subtitle: 'One minute, no exaggeration',
    lead: 'Sentinel only claims what it can measure. We tell you upfront what it protects and what it does not.',
    points: [
      {
        title: 'What does a VPN protect?',
        body: 'While connected, your device’s internet traffic travels through an encrypted WireGuard tunnel to the server you chose. People on the local network (e.g. café Wi-Fi) and your internet provider cannot see its content or destinations.',
      },
      {
        title: 'What can the server operator see?',
        body: 'Whoever runs the server can technically see which addresses your traffic goes to (not the content of HTTPS). Only use a server you trust.',
      },
      {
        title: 'What data is kept?',
        body: 'The app sends no usage data. On the server, WireGuard keeps the connected device’s last IP address in memory; Sentinel’s server scripts are configured to keep no traffic or DNS logs.',
      },
      {
        title: 'What does a VPN not protect?',
        body: 'Cookies, accounts you are signed in to, malware and a compromised device are not protected by a VPN.',
      },
      {
        title: 'How do I turn it off?',
        body: 'Use the “Disconnect” button on the home screen or the system VPN settings, any time.',
      },
    ],
  },
  doctor: {
    title: 'Connection Doctor',
    subtitle: 'Finds the problem step by step and tells you what to do',
    entry: 'Having trouble? Connection Doctor',
    run: 'Start diagnosis',
    rerun: 'Check again',
    intro: 'The Doctor only looks at what the phone and the tunnel can actually measure. Anything it cannot measure is shown as "not checked".',
    allGoodTitle: 'Everything looks good',
    allGoodBody: 'Every check that can be measured passed.',
    problemTitle: 'Problem found',
    checksTitle: 'Checks',
    notChecked: 'Not checked',
    checkTitles: {
      profile: 'Server profile',
      network: 'Internet connection',
      captivePortal: 'Wi-Fi sign-in page',
      otherVpn: 'Other VPN app',
      permission: 'VPN permission',
      tunnel: 'Tunnel',
      handshake: 'Server answer (handshake)',
      probe: 'In-tunnel verification',
    },
    reasons: {
      profile: { ok: 'A server profile is ready.', missing: 'No ready server profile. Add a server first.' },
      network: {
        wifi: 'Wi-Fi is connected and reaches the internet.',
        cellular: 'Mobile data is connected and reaches the internet.',
        ethernet: 'The network is connected and reaches the internet.',
        other: 'The network is connected and reaches the internet.',
        offline: 'The phone is not connected to any network. Turn on Wi-Fi or mobile data.',
        notValidated: 'There is a network, but the system could not confirm internet access. Check the router or mobile data.',
        unknown: 'The network state could not be read.',
      },
      captivePortal: {
        present:
          'This Wi-Fi wants a sign-in page (hotel, café, airport). Tap the "Sign in to network" notification, sign in, then connect again.',
        none: 'No sign-in page (captive portal).',
      },
      otherVpn: {
        active:
          'Another VPN app is active. Only one VPN can run at a time: turn it off or choose Sentinel in system settings.',
        none: 'No other VPN app is active.',
      },
      permission: {
        granted: 'VPN permission is granted.',
        missing: 'No VPN permission. The system will ask when you tap Connect.',
        unknown: 'The permission state could not be read.',
      },
      tunnel: { up: 'The tunnel is up.', connecting: 'The tunnel is being set up.', down: 'The tunnel is down.' },
      handshake: {
        fresh: 'There is a recent handshake with the server.',
        waiting: 'Waiting for the server to answer.',
        never:
          'The server never answered. This network may be blocking VPN traffic (UDP), or the server is down. Try another network (e.g. mobile data).',
        neverStealth:
          'The server never answered; this network may be blocking regular VPN traffic. Turn on blocking-resistant mode and try again.',
        stale: 'The last handshake is older than 3 minutes: the network changed or the server cannot be reached.',
        tunnelDown: 'Not checked because the tunnel is down.',
      },
      probe: {
        ok: 'The server confirmed your traffic arrives through the tunnel.',
        unreachable: 'The in-tunnel check point could not be reached; the path to the server may be broken.',
        mismatch: 'The check answer did not match the expected address. Do not trust this connection.',
        notOffered: 'This server does not offer a check point.',
        notRun: 'The check has not run yet.',
        tunnelDown: 'Not checked because the tunnel is down.',
      },
    },
    fixes: {
      addServer: 'Add server',
      connect: 'Connect',
      reconnect: 'Reconnect',
      enableStealth: 'Turn on blocking-resistant mode',
      openVpnSettings: 'Open system VPN settings',
      loginToWifi: '',
    },
  },
  units: {
    bytes: (n: number) => {
      if (n < 1024) {
        return `${n} B`;
      }
      if (n < 1024 * 1024) {
        return `${(n / 1024).toFixed(1)} KB`;
      }
      if (n < 1024 * 1024 * 1024) {
        return `${(n / (1024 * 1024)).toFixed(1)} MB`;
      }
      return `${(n / (1024 * 1024 * 1024)).toFixed(2)} GB`;
    },
    ms: (n: number) => `${Math.round(n)} ms`,
    hoursMinutes: (h: number, m: string) => `${h} h ${m} min`,
    minutesSeconds: (m: number, s: string) => `${m} min ${s} s`,
    seconds: (s: number) => `${s} s`,
    ago: (d: string) => `${d} ago`,
  },
};
