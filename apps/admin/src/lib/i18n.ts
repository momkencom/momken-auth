export type Locale = 'en' | 'ar';
export type Direction = 'ltr' | 'rtl';

export interface Translations {
  brand: {
    shortName: string;
    consoleName: string;
    consoleCrumb: string;
    navigationTitle: string;
    navigationDescription: string;
    openMenuAria: string;
    administratorFallback: string;
  };
  common: {
    refresh: string;
    signOut: string;
    signingOut: string;
    cancel: string;
    close: string;
    done: string;
    continue: string;
    back: string;
    saveChanges: string;
    saving: string;
    copy: string;
    copied: string;
    clipboardCopied: (label: string) => string;
    clipboardDenied: string;
    toggleThemeLight: string;
    toggleThemeDark: string;
    toggleThemeAria: string;
    switchLanguageLabel: string;
    switchLanguageAria: string;
    loadingFailed: string;
    sessionExpired: string;
    signOutFailed: string;
    signedOut: string;
    user: string;
    admin: string;
    active: string;
    suspended: string;
    verified: string;
    unverified: string;
    enabled: string;
    disabled: string;
    pending: string;
    success: string;
    failure: string;
    protectedLabel: string;
    systemAnonymous: string;
    downloadPng: string;
    more: string;
    openInAuthenticator: string;
  };
  nav: {
    overview: { label: string; description: string };
    principals: { label: string; description: string };
    clients: { label: string; description: string };
    grants: { label: string; description: string };
    signingKeys: { label: string; description: string };
    audit: { label: string; description: string };
    security: { label: string; description: string };
  };
  auth: {
    firstRunBadge: string;
    claimTitle: string;
    claimDescriptionPrefix: string;
    claimDescriptionSuffix: string;
    adminEmailLabel: string;
    displayNameLabel: string;
    displayNamePlaceholder: string;
    passwordMinLabel: string;
    confirmPasswordLabel: string;
    createAdminSubmit: string;
    initializing: string;
    passwordMinError: string;
    passwordMismatchError: string;
    claimFailed: string;
    controlPlaneBadge: string;
    mfaTitle: string;
    signInTitle: string;
    mfaDescription: string;
    signInDescription: (email: string) => string;
    emailLabel: string;
    passwordLabel: string;
    forgotPassword: string;
    signIn: string;
    signingIn: string;
    signInSuccess: string;
    signInFailed: string;
    enterTotpInfo: string;
    cookieBlockedToast: string;
    cookieBlockedBanner: string;
    authenticatorTab: string;
    recoveryCodeTab: string;
    totpCodeLabel: string;
    totpCodePlaceholder: string;
    recoveryCodeLabel: string;
    recoveryCodePlaceholder: string;
    verifyAndContinue: string;
    verifying: string;
    verificationFailed: string;
    adminRoleRequiredTitle: string;
    adminRoleRequiredBody: (identity: string, role: string) => string;
    signOutAndSwitch: string;
    resetPasswordTitle: string;
    resetPasswordDescription: string;
    requestTokenTab: string;
    applyTokenTab: string;
    accountEmailLabel: string;
    sendResetEmail: string;
    sending: string;
    resetQueuedToast: string;
    resetRequestFailed: string;
    resetTokenLabel: string;
    newPasswordMinLabel: string;
    resetPasswordSubmit: string;
    updating: string;
    passwordUpdatedToast: string;
    resetFailed: string;
    apiUnreachable: string;
    passwordTab: string;
    qrTab: string;
    qrTitle: string;
    qrScanHint: string;
    qrExpiresIn: (seconds: number) => string;
    qrExpired: string;
    qrDenied: string;
    qrRegenerate: string;
    qrOpenApprovePage: string;
    createAccountLink: string;
    accountPortalLink: string;
    orDivider: string;
    signInWithPasskey: string;
    passkeyAuthenticating: string;
    passkeyUnsupported: string;
    passkeyCancelled: string;
    passkeyAlreadyRegistered: string;
    passkeyDomainMismatch: string;
    passkeyAuthFailed: string;
  };
  overview: {
    principalsCard: string;
    principalsSub: (active: number, suspended: number) => string;
    clientsCard: string;
    clientsSub: (enabled: number, disabled: number) => string;
    signingKeysCard: string;
    activeKid: (kid: string) => string;
    noActiveSigningKey: string;
    auditEventsCard: string;
    auditSub: (failures: number) => string;
    oidcEndpointsTitle: string;
    oidcEndpointsDesc: string;
    inspectJwks: string;
    discoveryUnavailable: string;
    endpointLabels: {
      issuer: string;
      authorize: string;
      token: string;
      userinfo: string;
      jwks: string;
      revocation: string;
      introspection: string;
    };
    readinessTitle: string;
    readinessDesc: string;
    readinessConnected: string;
    readinessDialect: string;
    readinessEncryptionReady: string;
    readinessEncryptionMissing: string;
    recentAuditTitle: string;
    recentAuditDesc: string;
    fullLog: string;
    noAuditEvents: string;
  };
  principals: {
    title: string;
    description: string;
    searchPlaceholder: string;
    addPrincipal: string;
    filterLabels: {
      all: string;
      active: string;
      suspended: string;
    };
    emptyTitle: string;
    emptyDescription: string;
    noEmail: string;
    unnamedPrincipal: string;
    currentAdminTag: string;
    columns: {
      principal: string;
      subject: string;
      roleVerification: string;
      status: string;
      created: string;
      actions: string;
    };
    subjectCopyLabel: string;
    suspendButton: string;
    activateButton: string;
    promoteButton: string;
    demoteButton: string;
    createDialog: {
      title: string;
      description: string;
      emailLabel: string;
      displayNameLabel: string;
      displayNamePlaceholder: string;
      passwordLabel: string;
      roleLabel: string;
      verifiedLabel: string;
      submit: string;
      submitting: string;
      createdToast: (email: string) => string;
      failedToast: string;
    };
    statusDialog: {
      suspendTitle: string;
      activateTitle: string;
      suspendDescription: (target: string) => string;
      activateDescription: (target: string) => string;
      applying: string;
      confirmSuspend: string;
      confirmActivate: string;
      suspendedToast: string;
      activatedToast: string;
      failedToast: string;
    };
    roleDialog: {
      promoteTitle: string;
      demoteTitle: string;
      promoteDescription: (target: string) => string;
      demoteDescription: (target: string) => string;
      confirmPromote: string;
      confirmDemote: string;
      updatedToast: (role: string) => string;
      failedToast: string;
    };
    inspectButton: string;
    inspectorTitle: string;
    inspectorDesc: string;
    mfaLabel: string;
    sessionsCountLabel: string;
    grantsCountLabel: string;
    verifyEmailButton: string;
    verifiedEmailToast: string;
    revokeSessionsButton: string;
    revokedSessionsToast: (count: number) => string;
    resetMfaButton: string;
    resetMfaConfirm: string;
    resetMfaToast: string;
    recentActivityLabel: string;
    noRecentActivity: string;
    actionFailedToast: string;
  };
  clients: {
    title: string;
    description: string;
    searchPlaceholder: string;
    registerClient: string;
    emptyTitleNone: string;
    emptyTitleFiltered: string;
    emptyDescription: string;
    registerFirst: string;
    columns: {
      application: string;
      clientId: string;
      redirectUris: string;
      allowedScopes: string;
      enabled: string;
      edit: string;
    };
    clientTypeSuffix: (type: string) => string;
    clientIdCopyLabel: string;
    clientSecretCopyLabel: string;
    configureButton: string;
    clientTypeLabels: {
      public: string;
      confidential: string;
    };
    createDialog: {
      title: string;
      description: string;
      nameLabel: string;
      namePlaceholder: string;
      typeLabel: string;
      redirectsLabel: string;
      scopesLabel: string;
      requiredScope: string;
      submit: string;
      submitting: string;
      redirectRequiredError: string;
      createdToast: (name: string) => string;
      failedToast: string;
    };
    editDialog: {
      title: (name: string) => string;
      submit: string;
      updatedToast: (name: string) => string;
      failedToast: string;
    };
    secretDialog: {
      title: string;
      confidentialDesc: string;
      publicDesc: string;
      clientIdLabel: string;
      clientSecretLabel: string;
    };
    toggleToast: (name: string, enabled: boolean) => string;
    toggleFailedToast: string;
    rotateSecretButton: string;
    rotateSecretTitle: string;
    rotateSecretDesc: (name: string) => string;
    rotateSecretConfirm: string;
    rotateSecretSuccess: string;
    rotateSecretFailed: string;
    testPkceButton: string;
    qrButton: string;
    qrDialogTitle: (name: string) => string;
    qrDialogDesc: string;
    copyAuthorizeUrl: string;
  };
  grants: {
    title: string;
    description: string;
    searchPlaceholder: string;
    emptyTitle: string;
    emptyDescription: string;
    columns: {
      client: string;
      principal: string;
      scopes: string;
      status: string;
      issued: string;
      action: string;
    };
    revokedLabel: string;
    revokeButton: string;
    revokeTitle: string;
    revokeDesc: (clientName: string, identity: string) => string;
    revoking: string;
    confirmRevoke: string;
    revokedToast: string;
    revokeFailedToast: string;
  };
  signingKeys: {
    encryptionMissingTitle: string;
    jwksErrorTitle: string;
    encryptionMissingBody: string;
    title: string;
    description: string;
    rotateButton: string;
    emptyTitle: string;
    emptyDescription: string;
    columns: {
      kid: string;
      status: string;
      created: string;
      activated: string;
      retired: string;
      action: string;
    };
    statusLabels: {
      active: string;
      retiring: string;
      revoked: string;
    };
    kidCopyLabel: string;
    revokeButton: string;
    docsTitle: string;
    docsDescription: string;
    jwksTab: string;
    discoveryTab: string;
    jwksJsonCopyLabel: string;
    discoveryJsonCopyLabel: string;
    jwksUnavailable: string;
    discoveryUnavailable: string;
    rotateDialog: {
      title: string;
      description: string;
      confirm: string;
      rotating: string;
      successToast: (kid: string) => string;
      failedToast: string;
    };
    revokeDialog: {
      title: string;
      description: (kid: string) => string;
      confirm: string;
      revoking: string;
      successToast: (kid: string) => string;
      failedToast: string;
    };
  };
  audit: {
    title: string;
    description: string;
    searchPlaceholder: string;
    exportJson: string;
    exportedToast: string;
    outcomeLabels: {
      all: string;
      success: string;
      failure: string;
      pending: string;
    };
    rowsLabel: (count: number) => string;
    emptyTitle: string;
    emptyDescription: string;
    columns: {
      occurred: string;
      eventType: string;
      outcome: string;
      actor: string;
      metadata: string;
      details: string;
    };
    inspectButton: string;
    detailDialog: {
      eventId: string;
      actorPrincipal: string;
      none: string;
      metadataPayload: string;
    };
  };
  security: {
    profileTitle: string;
    profileDescription: string;
    emailLabel: string;
    displayNameLabel: string;
    roleLabel: string;
    principalIdLabel: string;
    totpTitle: string;
    totpDescription: string;
    enableTotp: string;
    newRecoveryCodes: string;
    disableTotp: string;
    factorStatusLabel: string;
    totpEnabled: string;
    totpNotEnrolled: string;
    remainingRecoveryCodes: string;
    sessionsTitle: string;
    sessionsDescription: string;
    noSessions: string;
    sessionColumns: {
      sessionId: string;
      created: string;
      expires: string;
      context: string;
      action: string;
    };
    currentSession: string;
    secondarySession: string;
    useSignOut: string;
    revokeSession: string;
    revokingSession: string;
    sessionRevokedToast: string;
    sessionRevokeFailed: string;
    enrollDialog: {
      step1Title: string;
      step1Desc: string;
      currentPasswordLabel: string;
      generating: string;
      step2Title: string;
      step2Desc: string;
      secretLabel: string;
      secretCopyLabel: string;
      uriLabel: string;
      uriCopyLabel: string;
      codeLabel: string;
      verifyEnable: string;
      verifying: string;
      enabledToast: string;
      startFailed: string;
      confirmFailed: string;
    };
    regenDialog: {
      title: string;
      description: string;
      submit: string;
      submitting: string;
      successToast: string;
      failedToast: string;
    };
    disableDialog: {
      title: string;
      description: string;
      submit: string;
      submitting: string;
      successToast: string;
      failedToast: string;
    };
    recoveryRevealDialog: {
      title: string;
      description: string;
      copyLabel: string;
      savedButton: string;
    };
    passkeys: {
      title: string;
      description: string;
      addButton: string;
      verifyButton: string;
      verifyingButton: string;
      verifySuccessToast: string;
      unsupportedNotice: string;
      emptyTitle: string;
      emptyDescription: string;
      deviceSingle: string;
      deviceMulti: string;
      syncedLabel: string;
      notSyncedLabel: string;
      neverUsed: string;
      removeButton: string;
      columns: {
        name: string;
        credentialId: string;
        type: string;
        created: string;
        lastUsed: string;
        action: string;
      };
      registerDialog: {
        title: string;
        description: string;
        nameLabel: string;
        namePlaceholder: string;
        currentPasswordLabel: string;
        passwordMinHint: string;
        submit: string;
        registering: string;
        successToast: string;
        failedToast: string;
      };
      removeDialog: {
        title: string;
        description: (name: string) => string;
        currentPasswordLabel: string;
        submit: string;
        removing: string;
        successToast: string;
        failedToast: string;
      };
    };
  };
  pages: {
    backToConsole: string;
    backToSignIn: string;
    register: {
      title: string;
      description: string;
      displayNameLabel: string;
      emailLabel: string;
      passwordLabel: string;
      confirmLabel: string;
      submit: string;
      submitting: string;
      acceptedTitle: string;
      acceptedDesc: (email: string) => string;
      resendButton: string;
      resentToast: string;
      alreadyHaveAccount: string;
    };
    verifyEmail: {
      title: string;
      description: string;
      tokenLabel: string;
      submit: string;
      verifying: string;
      successTitle: string;
      successDesc: string;
      goToAccount: string;
      resendTitle: string;
      resendButton: string;
      resentToast: string;
    };
    resetPassword: {
      title: string;
      description: string;
    };
    account: {
      title: string;
      subtitle: string;
      adminConsoleLink: string;
      qrApproveLink: string;
      tabs: {
        profile: string;
        security: string;
        sessions: string;
        apps: string;
      };
      profileCardTitle: string;
      profileCardDesc: string;
      displayNameLabel: string;
      updateProfileButton: string;
      profileUpdatedToast: string;
      passwordCardTitle: string;
      passwordCardDesc: string;
      currentPasswordLabel: string;
      newPasswordLabel: string;
      confirmPasswordLabel: string;
      changePasswordButton: string;
      passwordChangedToast: string;
      appsCardTitle: string;
      appsCardDesc: string;
      noAppsConnected: string;
      revokeAppButton: string;
      appRevokedToast: string;
    };
    qrApprove: {
      title: string;
      description: string;
      codeLabel: string;
      codePlaceholder: string;
      inspectButton: string;
      deviceLabel: string;
      unknownDevice: string;
      expiresLabel: string;
      statusLabel: string;
      approveButton: string;
      denyButton: string;
      approvedTitle: string;
      approvedDesc: string;
      deniedTitle: string;
      deniedDesc: string;
      signInPrompt: string;
    };
    oidcConsent: {
      title: string;
      description: string;
      invalidTitle: string;
      invalidDesc: string;
      signedInAs: string;
      clientRequestsAccess: (clientName: string) => string;
      redirectTarget: string;
      requestedScopes: string;
      scopeDescriptions: {
        openid: string;
        profile: string;
        email: string;
        offline_access: string;
      };
      approveButton: string;
      denyButton: string;
      approving: string;
      signInToAuthorize: string;
    };
    oidcCallback: {
      title: string;
      description: string;
      exchanging: string;
      errorTitle: string;
      idTokenClaims: string;
      userInfoResponse: string;
      tokenSummary: string;
      revokeTestButton: string;
      revokedToast: string;
    };
  };
}

export const TRANSLATIONS: Record<Locale, Translations> = {
  en: {
    brand: {
      shortName: 'Momken Auth',
      consoleName: 'Momken Auth Console',
      consoleCrumb: 'Console',
      navigationTitle: 'Momken Auth Navigation',
      navigationDescription: 'Console sections',
      openMenuAria: 'Open navigation menu',
      administratorFallback: 'Administrator',
    },
    common: {
      refresh: 'Refresh',
      signOut: 'Sign out',
      signingOut: 'Signing out…',
      cancel: 'Cancel',
      close: 'Close',
      done: 'Done',
      continue: 'Continue',
      back: 'Back',
      saveChanges: 'Save Changes',
      saving: 'Saving…',
      copy: 'Copy',
      copied: 'Copied',
      clipboardCopied: (label) => `${label} copied to clipboard`,
      clipboardDenied: 'Clipboard access was denied',
      toggleThemeLight: 'Switch to light mode',
      toggleThemeDark: 'Switch to dark mode',
      toggleThemeAria: 'Toggle theme',
      switchLanguageLabel: 'العربية',
      switchLanguageAria: 'Switch language to Arabic',
      loadingFailed: 'Failed to load console data',
      sessionExpired: 'Your administrator session has expired',
      signOutFailed: 'Sign out failed',
      signedOut: 'Signed out',
      user: 'User',
      admin: 'Administrator',
      active: 'Active',
      suspended: 'Suspended',
      verified: 'Verified',
      unverified: 'Unverified',
      enabled: 'Enabled',
      disabled: 'Disabled',
      pending: 'Pending',
      success: 'Success',
      failure: 'Failure',
      protectedLabel: 'Protected',
      systemAnonymous: 'system / anonymous',
      downloadPng: 'Download PNG',
      more: 'More',
      openInAuthenticator: 'Open in Authenticator App',
    },
    nav: {
      overview: {
        label: 'Overview',
        description:
          'Directory summary, OIDC endpoints, and recent security activity.',
      },
      principals: {
        label: 'Principals',
        description:
          'Provision users, manage roles, verification state, and account status.',
      },
      clients: {
        label: 'OAuth Clients',
        description:
          'Register and configure PKCE and confidential OIDC applications.',
      },
      grants: {
        label: 'Active Grants',
        description:
          'Inspect and revoke active OAuth token families across applications.',
      },
      signingKeys: {
        label: 'Signing Keys',
        description:
          'Rotate or revoke RS256 signing keys and inspect published JWKS metadata.',
      },
      audit: {
        label: 'Audit Log',
        description:
          'Review immutable authentication, MFA, and administrative events.',
      },
      security: {
        label: 'Account & MFA',
        description:
          'Manage your administrator sessions, TOTP 2FA, and recovery codes.',
      },
    },
    auth: {
      firstRunBadge: 'First-Run Initialization',
      claimTitle: 'Claim Administrator Access',
      claimDescriptionPrefix:
        'No administrator account exists yet in SQLite. Set the initial password for',
      claimDescriptionSuffix: 'to unlock the console.',
      adminEmailLabel: 'Administrator email',
      displayNameLabel: 'Display name',
      displayNamePlaceholder: 'Administrator',
      passwordMinLabel: 'Password (minimum 12 characters)',
      confirmPasswordLabel: 'Confirm password',
      createAdminSubmit: 'Create Administrator & Sign In',
      initializing: 'Initializing…',
      passwordMinError: 'Administrator password must be at least 12 characters',
      passwordMismatchError: 'Passwords do not match',
      claimFailed: 'Failed to claim administrator account',
      controlPlaneBadge: 'Identity Control Plane',
      mfaTitle: 'Two-Factor Verification',
      signInTitle: 'Sign in to Momken Auth',
      mfaDescription:
        'Complete sign-in with an authenticator code or single-use recovery code.',
      signInDescription: (email) =>
        `Sign in with your administrator account (${email}).`,
      emailLabel: 'Email',
      passwordLabel: 'Password',
      forgotPassword: 'Forgot password?',
      signIn: 'Sign In',
      signingIn: 'Signing in…',
      signInSuccess: 'Signed in to Momken Auth',
      signInFailed: 'Sign in failed',
      enterTotpInfo: 'Enter your two-factor authenticator code',
      cookieBlockedToast:
        'Sign-in succeeded, but your browser did not send the session cookie.',
      cookieBlockedBanner:
        'Your credentials were verified, but the browser blocked storing or sending the session cookie in this embedded frame. Allow partitioned/third-party cookies for this preview or open it in a standalone tab.',
      authenticatorTab: 'Authenticator',
      recoveryCodeTab: 'Recovery Code',
      totpCodeLabel: '6-digit TOTP code',
      totpCodePlaceholder: '123456',
      recoveryCodeLabel: 'Recovery code',
      recoveryCodePlaceholder: '20-character recovery code',
      verifyAndContinue: 'Verify & Continue',
      verifying: 'Verifying…',
      verificationFailed: 'Verification failed',
      adminRoleRequiredTitle: 'Administrator Role Required',
      adminRoleRequiredBody: (identity, role) =>
        `Signed in as ${identity} (${role}). Only administrator principals can access the control plane.`,
      signOutAndSwitch: 'Sign out and switch account',
      resetPasswordTitle: 'Reset Password',
      resetPasswordDescription:
        'Request a reset link via SMTP or apply an existing reset token.',
      requestTokenTab: 'Request Token',
      applyTokenTab: 'Apply Token',
      accountEmailLabel: 'Account email',
      sendResetEmail: 'Send Reset Email',
      sending: 'Sending…',
      resetQueuedToast:
        'If the email is eligible, password reset instructions have been queued',
      resetRequestFailed: 'Failed to request password reset',
      resetTokenLabel: 'Reset token',
      newPasswordMinLabel: 'New password (min 12 chars)',
      resetPasswordSubmit: 'Reset Password',
      updating: 'Updating…',
      passwordUpdatedToast: 'Password updated. Sign in with your new password.',
      resetFailed: 'Failed to reset password',
      apiUnreachable: 'Unable to reach Momken Auth API',
      passwordTab: 'Password',
      qrTab: 'QR Code',
      qrTitle: 'Sign in with a trusted device',
      qrScanHint:
        'Scan this code with an already signed-in device or open the approval link on mobile.',
      qrExpiresIn: (seconds) => `Expires in ${seconds}s`,
      qrExpired: 'This QR code has expired. Generate a new code to continue.',
      qrDenied: 'Sign-in request was denied on the approving device.',
      qrRegenerate: 'Generate New QR Code',
      qrOpenApprovePage: 'Open Approval Page',
      createAccountLink: 'Create account',
      accountPortalLink: 'Account portal',
      orDivider: 'or',
      signInWithPasskey: 'Sign in with Passkey',
      passkeyAuthenticating: 'Waiting for passkey…',
      passkeyUnsupported:
        'Passkeys (WebAuthn) are not supported in this browser or context.',
      passkeyCancelled: 'Passkey prompt was cancelled or timed out.',
      passkeyAlreadyRegistered:
        'This authenticator already has a passkey registered for your account.',
      passkeyDomainMismatch:
        'Passkey origin/RP ID does not match this domain. Configure WEBAUTHN_RP_ID and WEBAUTHN_ORIGIN on the server.',
      passkeyAuthFailed: 'Passkey authentication failed',
    },
    overview: {
      principalsCard: 'Principals',
      principalsSub: (active, suspended) =>
        `${active} active · ${suspended} suspended`,
      clientsCard: 'OAuth Clients',
      clientsSub: (enabled, disabled) =>
        `${enabled} enabled · ${disabled} disabled`,
      signingKeysCard: 'Signing Keys',
      activeKid: (kid) => `Active ${kid}`,
      noActiveSigningKey: 'No active signing key yet',
      auditEventsCard: 'Audit Events',
      auditSub: (failures) => `Recent window · ${failures} failures`,
      oidcEndpointsTitle: 'OIDC Discovery Endpoints',
      oidcEndpointsDesc:
        'Published authorization server metadata for PKCE and confidential clients.',
      inspectJwks: 'Inspect JWKS',
      discoveryUnavailable: 'Discovery metadata could not be loaded.',
      endpointLabels: {
        issuer: 'Issuer',
        authorize: 'Authorize Endpoint',
        token: 'Token Endpoint',
        userinfo: 'UserInfo Endpoint',
        jwks: 'JWKS URI',
        revocation: 'Revocation Endpoint',
        introspection: 'Introspection Endpoint',
      },
      readinessTitle: 'Runtime Readiness',
      readinessDesc: 'Database connectivity and cryptographic key readiness.',
      readinessConnected: 'Database connected',
      readinessDialect: 'SQL Dialect',
      readinessEncryptionReady: 'Encryption key configured',
      readinessEncryptionMissing: 'Encryption key missing',
      recentAuditTitle: 'Recent Audit Activity',
      recentAuditDesc:
        'Latest identity, credential, and administration actions recorded by the API.',
      fullLog: 'Full Log',
      noAuditEvents: 'No audit events have been recorded yet.',
    },
    principals: {
      title: 'Directory Principals',
      description:
        'Provision accounts, manage administrator roles, and enforce account suspension.',
      searchPlaceholder: 'Search email, name, subject…',
      addPrincipal: 'Add Principal',
      filterLabels: {
        all: 'All statuses',
        active: 'Active only',
        suspended: 'Suspended only',
      },
      emptyTitle: 'No matching principals',
      emptyDescription:
        'Adjust the search query or status filter to inspect other directory accounts.',
      noEmail: 'No primary email',
      unnamedPrincipal: 'Unnamed principal',
      currentAdminTag: 'Current admin',
      columns: {
        principal: 'Principal',
        subject: 'Subject',
        roleVerification: 'Role & Verification',
        status: 'Status',
        created: 'Created',
        actions: 'Actions',
      },
      subjectCopyLabel: 'Subject',
      suspendButton: 'Suspend',
      activateButton: 'Activate',
      promoteButton: 'Make Admin',
      demoteButton: 'Make User',
      createDialog: {
        title: 'Create Directory Principal',
        description:
          'Provision a new user or administrator account directly in the local directory.',
        emailLabel: 'Email address',
        displayNameLabel: 'Display name',
        displayNamePlaceholder: 'Optional display name',
        passwordLabel: 'Initial password (min 12 characters)',
        roleLabel: 'Role',
        verifiedLabel: 'Mark email as verified immediately',
        submit: 'Create Principal',
        submitting: 'Creating…',
        createdToast: (email) => `Created principal ${email}`,
        failedToast: 'Failed to create principal',
      },
      statusDialog: {
        suspendTitle: 'Suspend principal account?',
        activateTitle: 'Reactivate principal account?',
        suspendDescription: (target) =>
          `Suspending ${target} immediately revokes all active authentication sessions and prevents new logins.`,
        activateDescription: (target) =>
          `Reactivating ${target} restores sign-in access for this account.`,
        applying: 'Applying…',
        confirmSuspend: 'Suspend Account',
        confirmActivate: 'Activate Account',
        suspendedToast: 'Principal suspended and active sessions revoked',
        activatedToast: 'Principal reactivated',
        failedToast: 'Failed to update principal status',
      },
      roleDialog: {
        promoteTitle: 'Grant administrator role?',
        demoteTitle: 'Revoke administrator role?',
        promoteDescription: (target) =>
          `Promoting ${target} grants full administrative access to principals, OAuth clients, signing keys, and audit logs.`,
        demoteDescription: (target) =>
          `Changing ${target} to a standard user removes access to the administration control plane.`,
        confirmPromote: 'Grant Admin Role',
        confirmDemote: 'Set User Role',
        updatedToast: (role) => `Updated principal role to ${role}`,
        failedToast: 'Failed to update principal role',
      },
      inspectButton: 'Inspect',
      inspectorTitle: 'Principal Inspector',
      inspectorDesc:
        'Security posture, active sessions, OAuth grants, and administrative recovery actions.',
      mfaLabel: 'TOTP 2FA',
      sessionsCountLabel: 'Active Sessions',
      grantsCountLabel: 'Active OAuth Grants',
      verifyEmailButton: 'Mark Email Verified',
      verifiedEmailToast: 'Principal email marked verified',
      revokeSessionsButton: 'Revoke All Sessions',
      revokedSessionsToast: (count) => `Revoked ${count} active session(s)`,
      resetMfaButton: 'Reset MFA',
      resetMfaConfirm: 'Reset TOTP & recovery codes for this user?',
      resetMfaToast: 'Principal TOTP MFA reset',
      recentActivityLabel: 'Recent Principal Events',
      noRecentActivity: 'No recent events recorded for this principal.',
      actionFailedToast: 'Administrative action failed',
    },
    clients: {
      title: 'OAuth 2.0 & OIDC Clients',
      description:
        'Manage allowlisted application clients, PKCE enforcement, exact redirect URIs, and scopes.',
      searchPlaceholder: 'Filter clients or URIs…',
      registerClient: 'Register Client',
      emptyTitleNone: 'No OAuth clients registered',
      emptyTitleFiltered: 'No clients match your search',
      emptyDescription:
        'Register a public PKCE or confidential server client to issue authorization codes and RS256 ID tokens.',
      registerFirst: 'Register First Client',
      columns: {
        application: 'Application',
        clientId: 'Client ID',
        redirectUris: 'Redirect URIs',
        allowedScopes: 'Allowed Scopes',
        enabled: 'Enabled',
        edit: 'Edit',
      },
      clientTypeSuffix: (type) => `${type} client`,
      clientIdCopyLabel: 'Client ID',
      clientSecretCopyLabel: 'Client Secret',
      configureButton: 'Configure',
      clientTypeLabels: {
        public: 'Public (PKCE S256)',
        confidential: 'Confidential (Client Secret)',
      },
      createDialog: {
        title: 'Register OAuth 2.0 Client',
        description:
          'Wildcards in redirect URIs are blocked. HTTPS is required except for localhost development.',
        nameLabel: 'Application name',
        namePlaceholder: 'Momken Customer Portal',
        typeLabel: 'Client authentication type',
        redirectsLabel: 'Allowlisted redirect URIs (one per line)',
        scopesLabel: 'Allowed scopes',
        requiredScope: 'Required',
        submit: 'Create Client',
        submitting: 'Registering…',
        redirectRequiredError: 'Provide at least one exact redirect URI',
        createdToast: (name) => `Registered client ${name}`,
        failedToast: 'Failed to register OAuth client',
      },
      editDialog: {
        title: (name) => `Configure ${name}`,
        submit: 'Save Changes',
        updatedToast: (name) => `Updated ${name}`,
        failedToast: 'Failed to update OAuth client',
      },
      secretDialog: {
        title: 'Client Credentials Issued',
        confidentialDesc:
          'Copy the client secret now. It is hashed with Argon2id on the server and will never be shown again.',
        publicDesc:
          'Your public PKCE client is ready for authorization code flows.',
        clientIdLabel: 'Client ID',
        clientSecretLabel: 'Client Secret (one-time reveal)',
      },
      toggleToast: (name, enabled) =>
        `${name} ${enabled ? 'enabled' : 'disabled'}`,
      toggleFailedToast: 'Failed to update client status',
      rotateSecretButton: 'Rotate Secret',
      rotateSecretTitle: 'Rotate client secret?',
      rotateSecretDesc: (name) =>
        `Rotating the secret for ${name} invalidates the previous secret immediately.`,
      rotateSecretConfirm: 'Rotate Secret',
      rotateSecretSuccess: 'Client secret rotated — copy the new secret now',
      rotateSecretFailed: 'Failed to rotate client secret',
      testPkceButton: 'Test PKCE',
      qrButton: 'QR',
      qrDialogTitle: (name) => `Sign-in QR for ${name}`,
      qrDialogDesc:
        'Scan or share this OIDC authorization QR link to launch a PKCE flow for this application.',
      copyAuthorizeUrl: 'Authorize URL',
    },
    grants: {
      title: 'Active OAuth Grants',
      description:
        'Inspect active refresh/access token families issued across clients and revoke compromised sessions.',
      searchPlaceholder: 'Search client, user, or scopes…',
      emptyTitle: 'No OAuth grants issued yet',
      emptyDescription:
        'Authorizations appear here when users complete an OAuth 2.0 / OIDC sign-in flow.',
      columns: {
        client: 'Application',
        principal: 'User',
        scopes: 'Granted Scopes',
        status: 'Status',
        issued: 'Issued',
        action: 'Action',
      },
      revokedLabel: 'Revoked',
      revokeButton: 'Revoke',
      revokeTitle: 'Revoke OAuth token grant?',
      revokeDesc: (clientName, identity) =>
        `Revoking this grant immediately invalidates all access and refresh tokens for ${identity} on ${clientName}.`,
      revoking: 'Revoking…',
      confirmRevoke: 'Revoke Grant',
      revokedToast: 'OAuth grant and token family revoked',
      revokeFailedToast: 'Failed to revoke OAuth grant',
    },
    signingKeys: {
      encryptionMissingTitle: 'AUTH_ENCRYPTION_KEY is not configured',
      jwksErrorTitle: 'JWKS endpoint returned an error',
      encryptionMissingBody:
        'Private RSA signing keys are encrypted at rest using AUTH_ENCRYPTION_KEY (a base64-encoded 32-byte key). Add AUTH_ENCRYPTION_KEY in Settings → Secrets to generate, rotate, or publish JWKS signing keys.',
      title: 'RS256 Signing Keys',
      description:
        'Asymmetric keys used to sign OIDC ID tokens and OAuth access tokens. Retiring keys remain in JWKS until revoked.',
      rotateButton: 'Rotate Signing Key',
      emptyTitle: 'No signing keys persisted yet',
      emptyDescription:
        'Keys are automatically generated on first JWKS / OAuth token request or via manual rotation.',
      columns: {
        kid: 'Key ID (kid)',
        status: 'Status',
        created: 'Created',
        activated: 'Activated',
        retired: 'Retired',
        action: 'Action',
      },
      statusLabels: {
        active: 'Active',
        retiring: 'Retiring',
        revoked: 'Revoked',
      },
      kidCopyLabel: 'Key ID',
      revokeButton: 'Revoke',
      docsTitle: 'Published Federation Documents',
      docsDescription: 'Live JSON responses served from well-known OIDC endpoints.',
      jwksTab: 'JWKS Public Keys',
      discoveryTab: 'OIDC Discovery',
      jwksJsonCopyLabel: 'JWKS JSON',
      discoveryJsonCopyLabel: 'OIDC Discovery JSON',
      jwksUnavailable: 'JWKS document unavailable.',
      discoveryUnavailable: 'OIDC Discovery metadata unavailable.',
      rotateDialog: {
        title: 'Rotate active RS256 signing key?',
        description:
          'A new 2048-bit RSA keypair will become active immediately for new tokens. Existing keys are retained in JWKS so previously issued tokens remain verifiable until revoked.',
        confirm: 'Confirm Rotation',
        rotating: 'Rotating…',
        successToast: (kid) => `Rotated signing key (${kid})`,
        failedToast: 'Failed to rotate signing key',
      },
      revokeDialog: {
        title: 'Revoke retiring signing key?',
        description: (kid) =>
          `Revoking ${kid} removes it from the published JWKS immediately. Tokens signed by this key will no longer verify.`,
        confirm: 'Revoke Key',
        revoking: 'Revoking…',
        successToast: (kid) => `Revoked signing key (${kid})`,
        failedToast: 'Failed to revoke signing key',
      },
    },
    audit: {
      title: 'Security Audit Log',
      description:
        'Immutable trail of authentication, MFA, OAuth grant, and administration events.',
      searchPlaceholder: 'Search event type, actor, metadata…',
      exportJson: 'Export JSON',
      exportedToast: 'Audit log exported as JSON',
      outcomeLabels: {
        all: 'All outcomes',
        success: 'Success',
        failure: 'Failure',
        pending: 'Pending',
      },
      rowsLabel: (count) => `${count} rows`,
      emptyTitle: 'No audit events match the active filter',
      emptyDescription:
        'Clear the search input or switch outcome filter to inspect recent activity.',
      columns: {
        occurred: 'Occurred',
        eventType: 'Event Type',
        outcome: 'Outcome',
        actor: 'Actor Principal',
        metadata: 'Metadata',
        details: 'Details',
      },
      inspectButton: 'Inspect',
      detailDialog: {
        eventId: 'Event ID',
        actorPrincipal: 'Actor Principal',
        none: 'None',
        metadataPayload: 'Metadata Payload',
      },
    },
    security: {
      profileTitle: 'Administrator Profile',
      profileDescription:
        'Active principal details bound to your current browser session.',
      emailLabel: 'Email',
      displayNameLabel: 'Display Name',
      roleLabel: 'Role',
      principalIdLabel: 'Principal ID',
      totpTitle: 'Two-Factor Authentication (TOTP)',
      totpDescription:
        'Protect administrator access with RFC 6238 authenticator codes and single-use recovery codes.',
      enableTotp: 'Enable TOTP',
      newRecoveryCodes: 'New Recovery Codes',
      disableTotp: 'Disable',
      factorStatusLabel: 'Factor Status',
      totpEnabled: 'Enabled',
      totpNotEnrolled: 'Not enrolled',
      remainingRecoveryCodes: 'Remaining Recovery Codes',
      sessionsTitle: 'Active Authentication Sessions',
      sessionsDescription:
        'Revoke older or unrecognized browser sessions immediately. Enabling TOTP automatically revokes other active sessions.',
      noSessions: 'No active sessions found.',
      sessionColumns: {
        sessionId: 'Session ID',
        created: 'Created',
        expires: 'Expires',
        context: 'Context',
        action: 'Action',
      },
      currentSession: 'Current browser session',
      secondarySession: 'Secondary session',
      useSignOut: 'Use Sign out',
      revokeSession: 'Revoke',
      revokingSession: 'Revoking…',
      sessionRevokedToast: 'Session revoked',
      sessionRevokeFailed: 'Failed to revoke session',
      enrollDialog: {
        step1Title: 'Enroll Authenticator App',
        step1Desc:
          'Confirm your current administrator password to generate a TOTP secret. Requires AUTH_ENCRYPTION_KEY on the server.',
        currentPasswordLabel: 'Current password',
        generating: 'Generating…',
        step2Title: 'Verify Authenticator Setup',
        step2Desc:
          'Add this key to your authenticator app, then enter the 6-digit code to activate 2FA.',
        secretLabel: 'Base32 Secret Key',
        secretCopyLabel: 'TOTP Secret',
        uriLabel: 'otpauth:// URI',
        uriCopyLabel: 'otpauth URI',
        codeLabel: '6-digit code',
        verifyEnable: 'Verify & Enable',
        verifying: 'Verifying…',
        enabledToast: 'Authenticator TOTP enabled',
        startFailed: 'Failed to start TOTP enrollment',
        confirmFailed: 'Failed to verify authenticator code',
      },
      regenDialog: {
        title: 'Regenerate Recovery Codes',
        description:
          'Issuing 10 fresh recovery codes invalidates all unused previous recovery codes.',
        submit: 'Generate New Codes',
        submitting: 'Regenerating…',
        successToast: 'Recovery codes regenerated',
        failedToast: 'Failed to regenerate recovery codes',
      },
      disableDialog: {
        title: 'Disable TOTP Authentication',
        description:
          'Confirm your password and either a current authenticator code or an unused recovery code.',
        submit: 'Disable TOTP',
        submitting: 'Disabling…',
        successToast: 'TOTP two-factor authentication disabled',
        failedToast: 'Failed to disable TOTP',
      },
      recoveryRevealDialog: {
        title: 'Save Your Recovery Codes',
        description:
          'Each code works once if you lose access to your authenticator app. Store them securely — they will not be shown again.',
        copyLabel: 'Recovery Codes',
        savedButton: 'I Have Saved These Codes',
      },
      passkeys: {
        title: 'Passkeys (WebAuthn)',
        description:
          'Register hardware security keys or platform authenticators (Touch ID, Face ID, Windows Hello) for phishing-resistant sign-in.',
        addButton: 'Add Passkey',
        verifyButton: 'Test Passkey',
        verifyingButton: 'Verifying…',
        verifySuccessToast: 'Passkey verified and session refreshed',
        unsupportedNotice:
          'This browser does not support WebAuthn passkeys. Try a modern browser over HTTPS or localhost.',
        emptyTitle: 'No passkeys registered yet',
        emptyDescription:
          'Add a passkey to sign in quickly without entering your password or TOTP code.',
        deviceSingle: 'Device-bound',
        deviceMulti: 'Multi-device',
        syncedLabel: 'Synced',
        notSyncedLabel: 'Not synced',
        neverUsed: 'Never',
        removeButton: 'Remove',
        columns: {
          name: 'Label',
          credentialId: 'Credential ID',
          type: 'Type',
          created: 'Registered',
          lastUsed: 'Last Used',
          action: 'Action',
        },
        registerDialog: {
          title: 'Register a New Passkey',
          description:
            'Name your passkey and confirm your current password before completing verification on your device.',
          nameLabel: 'Passkey label',
          namePlaceholder: 'e.g. MacBook Touch ID, YubiKey 5',
          currentPasswordLabel: 'Current password',
          passwordMinHint: 'Confirm your password (minimum 12 characters).',
          submit: 'Continue to Device Prompt',
          registering: 'Waiting for device…',
          successToast: 'Passkey registered successfully',
          failedToast: 'Failed to register passkey',
        },
        removeDialog: {
          title: 'Remove passkey?',
          description: (name) =>
            `Confirm your current password to remove "${name}". You will no longer be able to sign in with it.`,
          currentPasswordLabel: 'Current password',
          submit: 'Remove Passkey',
          removing: 'Removing…',
          successToast: 'Passkey removed',
          failedToast: 'Failed to remove passkey',
        },
      },
    },
    pages: {
      backToConsole: 'Admin Console',
      backToSignIn: 'Back to Sign In',
      register: {
        title: 'Create a Momken Auth Account',
        description:
          'Register a directory account and verify your email address to sign in across connected apps.',
        displayNameLabel: 'Display name',
        emailLabel: 'Email address',
        passwordLabel: 'Password (min 12 characters)',
        confirmLabel: 'Confirm password',
        submit: 'Create Account',
        submitting: 'Creating account…',
        acceptedTitle: 'Check your email',
        acceptedDesc: (email) =>
          `If ${email} is eligible, a verification link has been sent. Once verified, you can sign in to your account portal.`,
        resendButton: 'Resend verification email',
        resentToast: 'Verification email queued',
        alreadyHaveAccount: 'Already have an account?',
      },
      verifyEmail: {
        title: 'Verify Your Email Address',
        description:
          'Confirm your verification token to activate sign-in for your account.',
        tokenLabel: 'Verification token',
        submit: 'Verify Email',
        verifying: 'Verifying…',
        successTitle: 'Email Verified',
        successDesc: 'Your email address is verified. You can now sign in.',
        goToAccount: 'Continue to Account Portal',
        resendTitle: 'Need a fresh verification email?',
        resendButton: 'Resend Verification',
        resentToast: 'If the account is eligible, a new verification email was queued',
      },
      resetPassword: {
        title: 'Reset Your Password',
        description:
          'Request a password reset email or apply your reset token below.',
      },
      account: {
        title: 'Account Portal',
        subtitle:
          'Manage your identity profile, password, two-factor authenticator, active sessions, and connected applications.',
        adminConsoleLink: 'Admin Console',
        qrApproveLink: 'Approve QR Login',
        tabs: {
          profile: 'Profile',
          security: 'Security & MFA',
          sessions: 'Sessions',
          apps: 'Connected Apps',
        },
        profileCardTitle: 'Identity Profile',
        profileCardDesc: 'Update how your name appears in OIDC profile claims.',
        displayNameLabel: 'Display name',
        updateProfileButton: 'Update Profile',
        profileUpdatedToast: 'Profile updated',
        passwordCardTitle: 'Change Password',
        passwordCardDesc:
          'Updating your password automatically revokes all other active sessions.',
        currentPasswordLabel: 'Current password',
        newPasswordLabel: 'New password (min 12 characters)',
        confirmPasswordLabel: 'Confirm new password',
        changePasswordButton: 'Update Password',
        passwordChangedToast: 'Password updated and other sessions revoked',
        appsCardTitle: 'Connected Applications',
        appsCardDesc:
          'OAuth applications currently authorized to access your identity.',
        noAppsConnected: 'No connected OAuth applications yet.',
        revokeAppButton: 'Revoke Access',
        appRevokedToast: 'Application access revoked',
      },
      qrApprove: {
        title: 'Approve Cross-Device Sign-In',
        description:
          'Review the requesting device before granting access to your Momken Auth session.',
        codeLabel: 'QR Approval Code',
        codePlaceholder: 'Paste QR approval code',
        inspectButton: 'Load Request',
        deviceLabel: 'Requesting Device',
        unknownDevice: 'Browser session',
        expiresLabel: 'Expires',
        statusLabel: 'Status',
        approveButton: 'Approve Sign-In',
        denyButton: 'Deny Request',
        approvedTitle: 'Sign-In Approved',
        approvedDesc: 'The other browser will sign in automatically within seconds.',
        deniedTitle: 'Request Denied',
        deniedDesc: 'No session was issued and the QR challenge was closed.',
        signInPrompt: 'Sign in first to approve or deny this device request.',
      },
      oidcConsent: {
        title: 'Authorize Application',
        description:
          'Review the requested permissions before returning to the application.',
        invalidTitle: 'Invalid Authorization Request',
        invalidDesc:
          'Missing or disallowed client_id, redirect_uri, scopes, or PKCE S256 challenge.',
        signedInAs: 'Signed in as',
        clientRequestsAccess: (clientName) =>
          `${clientName} is requesting permission to verify your identity.`,
        redirectTarget: 'Redirect destination',
        requestedScopes: 'Requested permissions',
        scopeDescriptions: {
          openid: 'Verify your unique Momken Auth identifier (sub)',
          profile: 'Read your display name',
          email: 'Read your email address and verification status',
          offline_access: 'Maintain access via rotating refresh tokens',
        },
        approveButton: 'Approve & Continue',
        denyButton: 'Deny',
        approving: 'Authorizing…',
        signInToAuthorize: 'Sign in to authorize this application',
      },
      oidcCallback: {
        title: 'OIDC PKCE Test Callback',
        description:
          'Authorization code exchange, RS256 ID token inspection, and UserInfo verification.',
        exchanging: 'Exchanging authorization code with /v1/oauth/token…',
        errorTitle: 'Authorization Error',
        idTokenClaims: 'ID Token Claims',
        userInfoResponse: 'UserInfo Endpoint Response',
        tokenSummary: 'Token Grant Summary',
        revokeTestButton: 'Revoke Refresh/Access Token',
        revokedToast: 'Token revoked',
      },
    },
  },
  ar: {
    brand: {
      shortName: 'مصادقة ممكن',
      consoleName: 'لوحة تحكم مصادقة ممكن',
      consoleCrumb: 'لوحة التحكم',
      navigationTitle: 'قائمة التنقل — مصادقة ممكن',
      navigationDescription: 'أقسام لوحة التحكم',
      openMenuAria: 'فتح قائمة التنقل',
      administratorFallback: 'المسؤول',
    },
    common: {
      refresh: 'تحديث',
      signOut: 'تسجيل الخروج',
      signingOut: 'جارٍ تسجيل الخروج…',
      cancel: 'إلغاء',
      close: 'إغلاق',
      done: 'تم',
      continue: 'متابعة',
      back: 'رجوع',
      saveChanges: 'حفظ التغييرات',
      saving: 'جارٍ الحفظ…',
      copy: 'نسخ',
      copied: 'تم النسخ',
      clipboardCopied: (label) => `تم نسخ ${label} إلى الحافظة`,
      clipboardDenied: 'تم رفض الوصول إلى الحافظة',
      toggleThemeLight: 'التبديل إلى الوضع الفاتح',
      toggleThemeDark: 'التبديل إلى الوضع الداكن',
      toggleThemeAria: 'تبديل المظهر',
      switchLanguageLabel: 'English',
      switchLanguageAria: 'التبديل إلى اللغة الإنجليزية',
      loadingFailed: 'تعذر تحميل بيانات لوحة التحكم',
      sessionExpired: 'انتهت صلاحية جلسة المسؤول',
      signOutFailed: 'تعذر تسجيل الخروج',
      signedOut: 'تم تسجيل الخروج',
      user: 'مستخدم',
      admin: 'مسؤول',
      active: 'نشط',
      suspended: 'معلّق',
      verified: 'موثّق',
      unverified: 'غير موثّق',
      enabled: 'مفعّل',
      disabled: 'معطّل',
      pending: 'قيد الانتظار',
      success: 'نجاح',
      failure: 'فشل',
      protectedLabel: 'محمي',
      systemAnonymous: 'النظام / مجهول',
      downloadPng: 'تنزيل PNG',
      more: 'المزيد',
      openInAuthenticator: 'فتح في تطبيق المصادقة',
    },
    nav: {
      overview: {
        label: 'نظرة عامة',
        description:
          'ملخص الدليل ونقاط اتصال OIDC وأحدث الأنشطة الأمنية.',
      },
      principals: {
        label: 'الهويات والمستخدمون',
        description:
          'إنشاء الحسابات وإدارة الصلاحيات وحالة التحقق وتعليق الحسابات.',
      },
      clients: {
        label: 'تطبيقات OAuth',
        description:
          'تسجيل وإعداد تطبيقات OIDC العامة والسرية وسياسات PKCE.',
      },
      grants: {
        label: 'الأذونات النشطة',
        description:
          'استعراض وإلغاء عائلات رموز OAuth النشطة عبر التطبيقات والمستخدمين.',
      },
      signingKeys: {
        label: 'مفاتيح التوقيع',
        description:
          'تدوير أو إلغاء مفاتيح التوقيع RS256 ومعاينة مستندات JWKS.',
      },
      audit: {
        label: 'سجل التدقيق',
        description:
          'استعراض السجل غير القابل للتعديل لعمليات الدخول والمصادقة والإدارة.',
      },
      security: {
        label: 'الحساب والمصادقة الثنائية',
        description:
          'إدارة جلسات المسؤول النشطة وتطبيق المصادقة الثنائية TOTP ورموز الاسترداد.',
      },
    },
    auth: {
      firstRunBadge: 'التهيئة الأولية',
      claimTitle: 'تعيين حساب المسؤول الأول',
      claimDescriptionPrefix:
        'لا يوجد حساب مسؤول حتى الآن في قاعدة البيانات. قم بتعيين كلمة المرور الأولية للحساب',
      claimDescriptionSuffix: 'لفتح لوحة التحكم.',
      adminEmailLabel: 'البريد الإلكتروني للمسؤول',
      displayNameLabel: 'الاسم الظاهر',
      displayNamePlaceholder: 'المسؤول',
      passwordMinLabel: 'كلمة المرور (12 حرفًا على الأقل)',
      confirmPasswordLabel: 'تأكيد كلمة المرور',
      createAdminSubmit: 'إنشاء حساب المسؤول وتسجيل الدخول',
      initializing: 'جارٍ التهيئة…',
      passwordMinError: 'يجب أن تتكون كلمة مرور المسؤول من 12 حرفًا على الأقل',
      passwordMismatchError: 'كلمتا المرور غير متطابقتين',
      claimFailed: 'تعذر إنشاء حساب المسؤول الأول',
      controlPlaneBadge: 'بوابة إدارة الهويات',
      mfaTitle: 'التحقق بخطوتين',
      signInTitle: 'تسجيل الدخول إلى مصادقة ممكن',
      mfaDescription:
        'أكمل تسجيل الدخول باستخدام رمز تطبيق المصادقة أو رمز استرداد لمرة واحدة.',
      signInDescription: (email) =>
        `سجّل الدخول باستخدام حساب المسؤول (${email}).`,
      emailLabel: 'البريد الإلكتروني',
      passwordLabel: 'كلمة المرور',
      forgotPassword: 'هل نسيت كلمة المرور؟',
      signIn: 'تسجيل الدخول',
      signingIn: 'جارٍ تسجيل الدخول…',
      signInSuccess: 'تم تسجيل الدخول إلى مصادقة ممكن',
      signInFailed: 'فشل تسجيل الدخول',
      enterTotpInfo: 'أدخل رمز المصادقة الثنائية المكوّن من 6 أرقام',
      cookieBlockedToast:
        'نجح التحقق من الدخول، لكن المتصفح لم يرسل ملف تعريف ارتباط الجلسة.',
      cookieBlockedBanner:
        'تم التحقق من بيانات الدخول، لكن المتصفح منع حفظ أو إرسال ملف تعريف ارتباط الجلسة داخل هذا الإطار المضمّن. يرجى السماح بملفات الارتباط المقسّمة أو فتح التطبيق في نافذة مستقلة.',
      authenticatorTab: 'تطبيق المصادقة',
      recoveryCodeTab: 'رمز الاسترداد',
      totpCodeLabel: 'رمز TOTP المكوّن من 6 أرقام',
      totpCodePlaceholder: '123456',
      recoveryCodeLabel: 'رمز الاسترداد',
      recoveryCodePlaceholder: 'رمز الاسترداد المكوّن من 20 حرفًا',
      verifyAndContinue: 'تحقق ومتابعة',
      verifying: 'جارٍ التحقق…',
      verificationFailed: 'فشل التحقق',
      adminRoleRequiredTitle: 'مطلوب صلاحيات المسؤول',
      adminRoleRequiredBody: (identity, role) =>
        `أنت مسجل الدخول حاليًا بالحساب ${identity} (${role}). يمكن لحسابات المسؤولين فقط الوصول إلى لوحة التحكم.`,
      signOutAndSwitch: 'تسجيل الخروج وتبديل الحساب',
      resetPasswordTitle: 'إعادة تعيين كلمة المرور',
      resetPasswordDescription:
        'اطلب رابط إعادة التعيين عبر البريد أو استخدم رمز استعادة متوفر لديك.',
      requestTokenTab: 'طلب رمز',
      applyTokenTab: 'تطبيق الرمز',
      accountEmailLabel: 'البريد الإلكتروني للحساب',
      sendResetEmail: 'إرسال بريد الاستعادة',
      sending: 'جارٍ الإرسال…',
      resetQueuedToast:
        'إذا كان البريد الإلكتروني مؤهلاً، فقد تم جدولة إرسال تعليمات إعادة التعيين',
      resetRequestFailed: 'تعذر طلب إعادة تعيين كلمة المرور',
      resetTokenLabel: 'رمز إعادة التعيين',
      newPasswordMinLabel: 'كلمة المرور الجديدة (12 حرفًا على الأقل)',
      resetPasswordSubmit: 'تحديث كلمة المرور',
      updating: 'جارٍ التحديث…',
      passwordUpdatedToast:
        'تم تحديث كلمة المرور. يمكنك الآن تسجيل الدخول بكلمة المرور الجديدة.',
      resetFailed: 'تعذر إعادة تعيين كلمة المرور',
      apiUnreachable: 'تعذر الاتصال بخدمة مصادقة ممكن',
      passwordTab: 'كلمة المرور',
      qrTab: 'رمز QR',
      qrTitle: 'الدخول عبر جهاز موثوق',
      qrScanHint:
        'امسح هذا الرمز من جهاز مسجّل الدخول مسبقًا أو افتح رابط الموافقة على هاتفك.',
      qrExpiresIn: (seconds) => `تنتهي الصلاحية خلال ${seconds} ثانية`,
      qrExpired: 'انتهت صلاحية رمز QR. أنشئ رمزًا جديدًا للمتابعة.',
      qrDenied: 'تم رفض طلب تسجيل الدخول من الجهاز الموافِق.',
      qrRegenerate: 'إنشاء رمز QR جديد',
      qrOpenApprovePage: 'فتح صفحة الموافقة',
      createAccountLink: 'إنشاء حساب جديد',
      accountPortalLink: 'بوابة الحساب',
      orDivider: 'أو',
      signInWithPasskey: 'الدخول بمفتاح المرور (Passkey)',
      passkeyAuthenticating: 'بانتظار مفتاح المرور…',
      passkeyUnsupported:
        'مفاتيح المرور (WebAuthn) غير مدعومة في هذا المتصفح أو السياق.',
      passkeyCancelled: 'تم إلغاء طلب مفتاح المرور أو انتهت مهلة الاستجابة.',
      passkeyAlreadyRegistered:
        'هذا الجهاز لديه مفتاح مرور مسجل بالفعل لهذا الحساب.',
      passkeyDomainMismatch:
        'نطاق الصفحة لا يطابق إعدادات WEBAUTHN_RP_ID و WEBAUTHN_ORIGIN على الخادم.',
      passkeyAuthFailed: 'تعذرت المصادقة بمفتاح المرور',
    },
    overview: {
      principalsCard: 'الهويات',
      principalsSub: (active, suspended) =>
        `${active} نشط · ${suspended} معلّق`,
      clientsCard: 'تطبيقات OAuth',
      clientsSub: (enabled, disabled) =>
        `${enabled} مفعّل · ${disabled} معطّل`,
      signingKeysCard: 'مفاتيح التوقيع',
      activeKid: (kid) => `النشط ${kid}`,
      noActiveSigningKey: 'لا يوجد مفتاح توقيع نشط بعد',
      auditEventsCard: 'أحداث التدقيق',
      auditSub: (failures) => `النطاق الأخير · ${failures} حالات فشل`,
      oidcEndpointsTitle: 'نقاط اكتشاف OIDC',
      oidcEndpointsDesc:
        'بيانات خادم التفويض المنشورة لتطبيقات PKCE والتطبيقات السرية.',
      inspectJwks: 'معاينة JWKS',
      discoveryUnavailable: 'تعذر تحميل بيانات الاكتشاف التلقائي.',
      endpointLabels: {
        issuer: 'الجهة المُصدرة (Issuer)',
        authorize: 'نقطة التفويض (Authorize)',
        token: 'نقطة الرموز (Token)',
        userinfo: 'بيانات المستخدم (UserInfo)',
        jwks: 'رابط مفاتيح JWKS',
        revocation: 'نقطة الإلغاء (Revocation)',
        introspection: 'نقطة فحص الرموز (Introspection)',
      },
      readinessTitle: 'جاهزية التشغيل',
      readinessDesc: 'اتصال قاعدة البيانات وجاهزية مفاتيح التشفير.',
      readinessConnected: 'قاعدة البيانات متصلة',
      readinessDialect: 'نوع قاعدة البيانات',
      readinessEncryptionReady: 'مفتاح التشفير مُهيأ',
      readinessEncryptionMissing: 'مفتاح التشفير مفقود',
      recentAuditTitle: 'أحدث أنشطة التدقيق',
      recentAuditDesc:
        'آخر عمليات الهوية وبيانات الاعتماد والإدارة المسجلة في الخادم.',
      fullLog: 'السجل الكامل',
      noAuditEvents: 'لم يتم تسجيل أي أحداث تدقيق بعد.',
    },
    principals: {
      title: 'هويات الدليل',
      description:
        'إنشاء حسابات جديدة وإدارة صلاحيات المسؤولين وتعليق أو تفعيل الحسابات.',
      searchPlaceholder: 'ابحث بالبريد أو الاسم أو المعرّف…',
      addPrincipal: 'إضافة هوية',
      filterLabels: {
        all: 'جميع الحالات',
        active: 'النشطة فقط',
        suspended: 'المعلّقة فقط',
      },
      emptyTitle: 'لا توجد هويات مطابقة',
      emptyDescription:
        'عدّل عبارة البحث أو عامل تصفية الحالة لاستعراض بقية الحسابات.',
      noEmail: 'لا يوجد بريد أساسي',
      unnamedPrincipal: 'حساب بدون اسم',
      currentAdminTag: 'المسؤول الحالي',
      columns: {
        principal: 'الحساب',
        subject: 'المعرّف (Subject)',
        roleVerification: 'الصلاحية والتوثيق',
        status: 'الحالة',
        created: 'تاريخ الإنشاء',
        actions: 'الإجراءات',
      },
      subjectCopyLabel: 'المعرّف',
      suspendButton: 'تعليق',
      activateButton: 'تفعيل',
      promoteButton: 'ترقية لمسؤول',
      demoteButton: 'تحويل لمستخدم',
      createDialog: {
        title: 'إنشاء هوية جديدة',
        description:
          'أضف حساب مستخدم أو مسؤول مباشرة إلى دليل الهويات المحلي.',
        emailLabel: 'البريد الإلكتروني',
        displayNameLabel: 'الاسم الظاهر',
        displayNamePlaceholder: 'اسم اختياري للعرض',
        passwordLabel: 'كلمة المرور الأولية (12 حرفًا على الأقل)',
        roleLabel: 'الصلاحية',
        verifiedLabel: 'توثيق البريد الإلكتروني مباشرة',
        submit: 'إنشاء الحساب',
        submitting: 'جارٍ الإنشاء…',
        createdToast: (email) => `تم إنشاء الحساب ${email}`,
        failedToast: 'تعذر إنشاء الحساب',
      },
      statusDialog: {
        suspendTitle: 'هل تريد تعليق هذا الحساب؟',
        activateTitle: 'هل تريد إعادة تفعيل هذا الحساب؟',
        suspendDescription: (target) =>
          `سيؤدي تعليق ${target} إلى إبطال جميع جلسات الدخول النشطة فورًا ومنع تسجيل الدخول مجددًا.`,
        activateDescription: (target) =>
          `ستؤدي إعادة تفعيل ${target} إلى استعادة إمكانية تسجيل الدخول لهذا الحساب.`,
        applying: 'جارٍ التطبيق…',
        confirmSuspend: 'تعليق الحساب',
        confirmActivate: 'تفعيل الحساب',
        suspendedToast: 'تم تعليق الحساب وإبطال جميع جلساته النشطة',
        activatedToast: 'تمت إعادة تفعيل الحساب',
        failedToast: 'تعذر تحديث حالة الحساب',
      },
      roleDialog: {
        promoteTitle: 'منح صلاحية المسؤول؟',
        demoteTitle: 'سحب صلاحية المسؤول؟',
        promoteDescription: (target) =>
          `ترقية ${target} تمنح صلاحية إدارية كاملة على الهويات وتطبيقات OAuth ومفاتيح التوقيع وسجلات التدقيق.`,
        demoteDescription: (target) =>
          `تحويل ${target} إلى مستخدم عادي يزيل صلاحية الوصول إلى لوحة التحكم الإدارية.`,
        confirmPromote: 'ترقية إلى مسؤول',
        confirmDemote: 'تعيين كمستخدم',
        updatedToast: (role) => `تم تحديث الصلاحية إلى ${role}`,
        failedToast: 'تعذر تحديث صلاحية الحساب',
      },
      inspectButton: 'فحص',
      inspectorTitle: 'مفتّش الحساب',
      inspectorDesc:
        'الحالة الأمنية والجلسات النشطة وأذونات OAuth وإجراءات الاسترداد الإدارية.',
      mfaLabel: 'المصادقة الثنائية TOTP',
      sessionsCountLabel: 'الجلسات النشطة',
      grantsCountLabel: 'أذونات OAuth النشطة',
      verifyEmailButton: 'توثيق البريد يدويًا',
      verifiedEmailToast: 'تم توثيق البريد الإلكتروني للحساب',
      revokeSessionsButton: 'إبطال جميع الجلسات',
      revokedSessionsToast: (count) => `تم إبطال ${count} جلسة نشطة`,
      resetMfaButton: 'إعادة ضبط المصادقة الثنائية',
      resetMfaConfirm: 'هل تريد حذف إعدادات TOTP ورموز الاسترداد لهذا المستخدم؟',
      resetMfaToast: 'تمت إعادة ضبط المصادقة الثنائية للحساب',
      recentActivityLabel: 'أحدث أحداث الحساب',
      noRecentActivity: 'لا توجد أحداث مسجلة مؤخرًا لهذا الحساب.',
      actionFailedToast: 'فشل تنفيذ الإجراء الإداري',
    },
    clients: {
      title: 'تطبيقات OAuth 2.0 و OIDC',
      description:
        'إدارة التطبيقات المسموح بها وفرض PKCE وعناوين إعادة التوجيه الدقيقة والنطاقات.',
      searchPlaceholder: 'تصفية التطبيقات أو الروابط…',
      registerClient: 'تسجيل تطبيق',
      emptyTitleNone: 'لا توجد تطبيقات OAuth مسجلة',
      emptyTitleFiltered: 'لا توجد تطبيقات مطابقة للبحث',
      emptyDescription:
        'سجّل تطبيق PKCE عامًا أو تطبيق خادم سريًا لإصدار رموز التفويض ورموز الهوية RS256.',
      registerFirst: 'تسجيل أول تطبيق',
      columns: {
        application: 'التطبيق',
        clientId: 'معرّف التطبيق (Client ID)',
        redirectUris: 'روابط إعادة التوجيه',
        allowedScopes: 'النطاقات المسموحة',
        enabled: 'التفعيل',
        edit: 'تعديل',
      },
      clientTypeSuffix: (type) => `تطبيق ${type}`,
      clientIdCopyLabel: 'معرّف التطبيق',
      clientSecretCopyLabel: 'سر التطبيق',
      configureButton: 'إعداد',
      clientTypeLabels: {
        public: 'عام (PKCE S256)',
        confidential: 'سري (Client Secret)',
      },
      createDialog: {
        title: 'تسجيل تطبيق OAuth 2.0',
        description:
          'الرموز الشاملة (*) ممنوعة في روابط إعادة التوجيه. يلزم HTTPS باستثناء بيئة التطوير المحلية localhost.',
        nameLabel: 'اسم التطبيق',
        namePlaceholder: 'بوابة عملاء ممكن',
        typeLabel: 'نوع مصادقة التطبيق',
        redirectsLabel: 'روابط إعادة التوجيه المسموحة (رابط في كل سطر)',
        scopesLabel: 'النطاقات المسموحة',
        requiredScope: 'إلزامي',
        submit: 'إنشاء التطبيق',
        submitting: 'جارٍ التسجيل…',
        redirectRequiredError: 'أدخل رابط إعادة توجيه واحدًا على الأقل',
        createdToast: (name) => `تم تسجيل التطبيق ${name}`,
        failedToast: 'تعذر تسجيل تطبيق OAuth',
      },
      editDialog: {
        title: (name) => `إعداد ${name}`,
        submit: 'حفظ التغييرات',
        updatedToast: (name) => `تم تحديث ${name}`,
        failedToast: 'تعذر تحديث إعدادات التطبيق',
      },
      secretDialog: {
        title: 'تم إصدار بيانات اعتماد التطبيق',
        confidentialDesc:
          'انسخ سر التطبيق الآن. يتم تجزئته باستخدام Argon2id على الخادم ولن يظهر مرة أخرى.',
        publicDesc: 'تطبيق PKCE العام جاهز الآن لتدفقات رمز التفويض.',
        clientIdLabel: 'معرّف التطبيق (Client ID)',
        clientSecretLabel: 'سر التطبيق (يظهر مرة واحدة)',
      },
      toggleToast: (name, enabled) =>
        `تم ${enabled ? 'تفعيل' : 'تعطيل'} التطبيق ${name}`,
      toggleFailedToast: 'تعذر تحديث حالة التطبيق',
      rotateSecretButton: 'تدوير السر',
      rotateSecretTitle: 'تدوير سر التطبيق؟',
      rotateSecretDesc: (name) =>
        `سيؤدي تدوير السر للتطبيق ${name} إلى إبطال السر السابق فورًا.`,
      rotateSecretConfirm: 'تدوير السر',
      rotateSecretSuccess: 'تم تدوير سر التطبيق — انسخ السر الجديد الآن',
      rotateSecretFailed: 'تعذر تدوير سر التطبيق',
      testPkceButton: 'اختبار PKCE',
      qrButton: 'QR',
      qrDialogTitle: (name) => `رمز QR لتسجيل الدخول — ${name}`,
      qrDialogDesc:
        'امسح أو شارك رابط تفويض OIDC هذا لبدء تدفق PKCE لهذا التطبيق.',
      copyAuthorizeUrl: 'رابط التفويض',
    },
    grants: {
      title: 'أذونات OAuth النشطة',
      description:
        'استعراض عائلات رموز الوصول والتحديث الصادرة للتطبيقات وإلغاء الأذونات المخترقة.',
      searchPlaceholder: 'ابحث باسم التطبيق أو المستخدم أو النطاق…',
      emptyTitle: 'لا توجد أذونات OAuth صادرة بعد',
      emptyDescription:
        'تظهر الأذونات هنا عند إتمام المستخدمين تدفقات تسجيل الدخول عبر OAuth 2.0 / OIDC.',
      columns: {
        client: 'التطبيق',
        principal: 'المستخدم',
        scopes: 'النطاقات الممنوحة',
        status: 'الحالة',
        issued: 'تاريخ الإصدار',
        action: 'الإجراء',
      },
      revokedLabel: 'ملغى',
      revokeButton: 'إلغاء',
      revokeTitle: 'إلغاء إذن OAuth؟',
      revokeDesc: (clientName, identity) =>
        `سيؤدي إلغاء هذا الإذن إلى إبطال جميع رموز الوصول والتحديث للحساب ${identity} على ${clientName} فورًا.`,
      revoking: 'جارٍ الإلغاء…',
      confirmRevoke: 'إلغاء الإذن',
      revokedToast: 'تم إلغاء إذن OAuth وعائلة الرموز',
      revokeFailedToast: 'تعذر إلغاء إذن OAuth',
    },
    signingKeys: {
      encryptionMissingTitle: 'مفتاح التشفير AUTH_ENCRYPTION_KEY غير مُعدّ',
      jwksErrorTitle: 'تعذر جلب مستند JWKS',
      encryptionMissingBody:
        'يتم تشفير مفاتيح التوقيع الخاصة RSA باستخدام AUTH_ENCRYPTION_KEY (مفتاح base64 بطول 32 بايت). أضف AUTH_ENCRYPTION_KEY في الإعدادات ← الأسرار لإنشاء مفاتيح JWKS أو تدويرها أو نشرها.',
      title: 'مفاتيح التوقيع RS256',
      description:
        'المفاتيح غير المتماثلة المستخدمة لتوقيع رموز الهوية والوصول. تبقى المفاتيح المتقاعدة في JWKS حتى يتم إلغاؤها.',
      rotateButton: 'تدوير مفتاح التوقيع',
      emptyTitle: 'لا توجد مفاتيح توقيع محفوظة بعد',
      emptyDescription:
        'يتم إنشاء المفاتيح تلقائيًا عند أول طلب JWKS أو OAuth أو عبر التدوير اليدوي.',
      columns: {
        kid: 'معرّف المفتاح (kid)',
        status: 'الحالة',
        created: 'تاريخ الإنشاء',
        activated: 'تاريخ التفعيل',
        retired: 'تاريخ التقاعد',
        action: 'الإجراء',
      },
      statusLabels: {
        active: 'نشط',
        retiring: 'قيد التقاعد',
        revoked: 'ملغى',
      },
      kidCopyLabel: 'معرّف المفتاح',
      revokeButton: 'إلغاء',
      docsTitle: 'مستندات الاتحاد المنشورة',
      docsDescription: 'استجابات JSON المباشرة المنشورة عبر نقاط OIDC القياسية.',
      jwksTab: 'مفاتيح JWKS العامة',
      discoveryTab: 'بيانات اكتشاف OIDC',
      jwksJsonCopyLabel: 'مستند JWKS',
      discoveryJsonCopyLabel: 'مستند اكتشاف OIDC',
      jwksUnavailable: 'مستند JWKS غير متاح حاليًا.',
      discoveryUnavailable: 'بيانات اكتشاف OIDC غير متاحة حاليًا.',
      rotateDialog: {
        title: 'تدوير مفتاح التوقيع النشط RS256؟',
        description:
          'سيتم تفعيل زوج مفاتيح RSA جديد بطول 2048 بت فورًا للرموز الجديدة، مع إبقاء المفاتيح السابقة في JWKS للتحقق من الرموز القائمة حتى إلغائها.',
        confirm: 'تأكيد التدوير',
        rotating: 'جارٍ التدوير…',
        successToast: (kid) => `تم تدوير مفتاح التوقيع (${kid})`,
        failedToast: 'تعذر تدوير مفتاح التوقيع',
      },
      revokeDialog: {
        title: 'إلغاء مفتاح التوقيع المتقاعد؟',
        description: (kid) =>
          `سيؤدي إلغاء المفتاح ${kid} إلى إزالته فورًا من مستند JWKS المنشور ولن يتم التحقق من الرموز الموقعة به بعد الآن.`,
        confirm: 'إلغاء المفتاح',
        revoking: 'جارٍ الإلغاء…',
        successToast: (kid) => `تم إلغاء مفتاح التوقيع (${kid})`,
        failedToast: 'تعذر إلغاء مفتاح التوقيع',
      },
    },
    audit: {
      title: 'سجل التدقيق الأمني',
      description:
        'سجل غير قابل للتعديل لأحداث تسجيل الدخول والمصادقة الثنائية ومنح OAuth والإدارة.',
      searchPlaceholder: 'ابحث بنوع الحدث أو الفاعل أو البيانات…',
      exportJson: 'تصدير JSON',
      exportedToast: 'تم تصدير سجل التدقيق بصيغة JSON',
      outcomeLabels: {
        all: 'جميع النتائج',
        success: 'ناجح',
        failure: 'فاشل',
        pending: 'قيد الانتظار',
      },
      rowsLabel: (count) => `${count} صف`,
      emptyTitle: 'لا توجد أحداث مطابقة للتصفية الحالية',
      emptyDescription:
        'امسح عبارة البحث أو بدّل تصفية النتيجة لعرض الأنشطة الأخيرة.',
      columns: {
        occurred: 'وقت الحدث',
        eventType: 'نوع الحدث',
        outcome: 'النتيجة',
        actor: 'الفاعل',
        metadata: 'البيانات الوصفية',
        details: 'التفاصيل',
      },
      inspectButton: 'معاينة',
      detailDialog: {
        eventId: 'معرّف الحدث',
        actorPrincipal: 'معرّف الفاعل',
        none: 'لا يوجد',
        metadataPayload: 'حمولة البيانات الوصفية',
      },
    },
    security: {
      profileTitle: 'ملف المسؤول',
      profileDescription: 'بيانات الحساب المرتبطة بجلستك الحالية في المتصفح.',
      emailLabel: 'البريد الإلكتروني',
      displayNameLabel: 'الاسم الظاهر',
      roleLabel: 'الصلاحية',
      principalIdLabel: 'معرّف الحساب',
      totpTitle: 'المصادقة الثنائية (TOTP)',
      totpDescription:
        'احمِ حساب المسؤول برموز تطبيق المصادقة RFC 6238 ورموز الاسترداد أحادية الاستخدام.',
      enableTotp: 'تفعيل المصادقة الثنائية',
      newRecoveryCodes: 'إصدار رموز استرداد جديدة',
      disableTotp: 'تعطيل',
      factorStatusLabel: 'حالة التحقق الثنائي',
      totpEnabled: 'مفعّل',
      totpNotEnrolled: 'غير مفعّل',
      remainingRecoveryCodes: 'رموز الاسترداد المتبقية',
      sessionsTitle: 'جلسات المصادقة النشطة',
      sessionsDescription:
        'أبطل الجلسات القديمة أو غير المعروفة فورًا. تفعيل TOTP يُبطل جميع الجلسات الأخرى تلقائيًا.',
      noSessions: 'لا توجد جلسات نشطة حاليًا.',
      sessionColumns: {
        sessionId: 'معرّف الجلسة',
        created: 'تاريخ الإنشاء',
        expires: 'تنتهي خلال',
        context: 'السياق',
        action: 'الإجراء',
      },
      currentSession: 'جلسة المتصفح الحالية',
      secondarySession: 'جلسة أخرى',
      useSignOut: 'استخدم تسجيل الخروج',
      revokeSession: 'إبطال',
      revokingSession: 'جارٍ الإبطال…',
      sessionRevokedToast: 'تم إبطال الجلسة',
      sessionRevokeFailed: 'تعذر إبطال الجلسة',
      enrollDialog: {
        step1Title: 'ربط تطبيق المصادقة',
        step1Desc:
          'أكّد كلمة مرور المسؤول الحالية لإنشاء سر TOTP. يتطلب وجود AUTH_ENCRYPTION_KEY على الخادم.',
        currentPasswordLabel: 'كلمة المرور الحالية',
        generating: 'جارٍ الإنشاء…',
        step2Title: 'تأكيد إعداد المصادقة',
        step2Desc:
          'أضف هذا المفتاح إلى تطبيق المصادقة لديك ثم أدخل الرمز المكوّن من 6 أرقام لتفعيل الحماية الثنائية.',
        secretLabel: 'المفتاح السري Base32',
        secretCopyLabel: 'سر TOTP',
        uriLabel: 'رابط otpauth://',
        uriCopyLabel: 'رابط otpauth',
        codeLabel: 'رمز التحقق من 6 أرقام',
        verifyEnable: 'تحقق وتفعيل',
        verifying: 'جارٍ التحقق…',
        enabledToast: 'تم تفعيل المصادقة الثنائية TOTP',
        startFailed: 'تعذر بدء إعداد المصادقة الثنائية',
        confirmFailed: 'تعذر التحقق من رمز المصادقة',
      },
      regenDialog: {
        title: 'إعادة توليد رموز الاسترداد',
        description:
          'سيؤدي إصدار 10 رموز استرداد جديدة إلى إبطال جميع الرموز السابقة غير المستخدمة.',
        submit: 'توليد رموز جديدة',
        submitting: 'جارٍ التوليد…',
        successToast: 'تمت إعادة توليد رموز الاسترداد',
        failedToast: 'تعذر إعادة توليد رموز الاسترداد',
      },
      disableDialog: {
        title: 'تعطيل المصادقة الثنائية TOTP',
        description:
          'أكّد كلمة المرور وأدخل رمزًا حاليًا من تطبيق المصادقة أو أحد رموز الاسترداد.',
        submit: 'تعطيل المصادقة الثنائية',
        submitting: 'جارٍ التعطيل…',
        successToast: 'تم تعطيل المصادقة الثنائية TOTP',
        failedToast: 'تعذر تعطيل المصادقة الثنائية',
      },
      recoveryRevealDialog: {
        title: 'احفظ رموز الاسترداد الخاصة بك',
        description:
          'يعمل كل رمز مرة واحدة فقط عند فقدان الوصول لتطبيق المصادقة. احفظها في مكان آمن — لن تُعرض مرة أخرى.',
        copyLabel: 'رموز الاسترداد',
        savedButton: 'تم حفظ الرموز بأمان',
      },
      passkeys: {
        title: 'مفاتيح المرور (WebAuthn)',
        description:
          'سجّل مفاتيح الأمان المادية أو مصادقة الجهاز (Touch ID / Face ID / Windows Hello) لتسجيل دخول مقاوم للتصيد.',
        addButton: 'إضافة مفتاح مرور',
        verifyButton: 'اختبار مفتاح المرور',
        verifyingButton: 'جارٍ التحقق…',
        verifySuccessToast: 'تم التحقق من مفتاح المرور وتحديث الجلسة',
        unsupportedNotice:
          'هذا المتصفح لا يدعم مفاتيح المرور WebAuthn. استخدم متصفحًا حديثًا عبر HTTPS أو localhost.',
        emptyTitle: 'لا توجد مفاتيح مرور مسجلة بعد',
        emptyDescription:
          'أضف مفتاح مرور لتسجيل الدخول بسرعة دون إدخال كلمة المرور أو رمز TOTP.',
        deviceSingle: 'مرتبط بالجهاز',
        deviceMulti: 'متعدد الأجهزة',
        syncedLabel: 'متزامن',
        notSyncedLabel: 'غير متزامن',
        neverUsed: 'لم يُستخدم بعد',
        removeButton: 'إزالة',
        columns: {
          name: 'التسمية',
          credentialId: 'معرّف المفتاح',
          type: 'النوع',
          created: 'تاريخ التسجيل',
          lastUsed: 'آخر استخدام',
          action: 'الإجراء',
        },
        registerDialog: {
          title: 'تسجيل مفتاح مرور جديد',
          description:
            'اختر اسمًا لمفتاح المرور وأكّد كلمة المرور الحالية قبل إتمام التحقق على جهازك.',
          nameLabel: 'اسم مفتاح المرور',
          namePlaceholder: 'مثال: MacBook Touch ID أو YubiKey',
          currentPasswordLabel: 'كلمة المرور الحالية',
          passwordMinHint: 'أكّد كلمة المرور (12 حرفًا على الأقل).',
          submit: 'المتابعة إلى مطالبة الجهاز',
          registering: 'بانتظار استجابة الجهاز…',
          successToast: 'تم تسجيل مفتاح المرور بنجاح',
          failedToast: 'تعذر تسجيل مفتاح المرور',
        },
        removeDialog: {
          title: 'هل تريد إزالة مفتاح المرور؟',
          description: (name) =>
            `أكّد كلمة المرور الحالية لإزالة "${name}". لن تتمكن من استخدامه لتسجيل الدخول بعد ذلك.`,
          currentPasswordLabel: 'كلمة المرور الحالية',
          submit: 'إزالة مفتاح المرور',
          removing: 'جارٍ الإزالة…',
          successToast: 'تمت إزالة مفتاح المرور',
          failedToast: 'تعذرت إزالة مفتاح المرور',
        },
      },
    },
    pages: {
      backToConsole: 'لوحة تحكم المسؤول',
      backToSignIn: 'العودة إلى تسجيل الدخول',
      register: {
        title: 'إنشاء حساب مصادقة ممكن',
        description:
          'سجّل حسابًا في الدليل ووثّق بريدك الإلكتروني لتسجيل الدخول عبر التطبيقات المتصلة.',
        displayNameLabel: 'الاسم الظاهر',
        emailLabel: 'البريد الإلكتروني',
        passwordLabel: 'كلمة المرور (12 حرفًا على الأقل)',
        confirmLabel: 'تأكيد كلمة المرور',
        submit: 'إنشاء الحساب',
        submitting: 'جارٍ إنشاء الحساب…',
        acceptedTitle: 'تحقق من بريدك الإلكتروني',
        acceptedDesc: (email) =>
          `إذا كان البريد ${email} مؤهلاً، فقد تم إرسال رابط التحقق. بعد التوثيق يمكنك تسجيل الدخول إلى بوابة حسابك.`,
        resendButton: 'إعادة إرسال بريد التحقق',
        resentToast: 'تم جدولة إرسال بريد التحقق',
        alreadyHaveAccount: 'لديك حساب بالفعل؟',
      },
      verifyEmail: {
        title: 'توثيق البريد الإلكتروني',
        description: 'أكّد رمز التحقق لتفعيل تسجيل الدخول لحسابك.',
        tokenLabel: 'رمز التحقق',
        submit: 'توثيق البريد',
        verifying: 'جارٍ التحقق…',
        successTitle: 'تم توثيق البريد الإلكتروني',
        successDesc: 'بريدك الإلكتروني موثّق الآن. يمكنك تسجيل الدخول.',
        goToAccount: 'المتابعة إلى بوابة الحساب',
        resendTitle: 'هل تحتاج إلى رابط تحقق جديد؟',
        resendButton: 'إعادة إرسال التحقق',
        resentToast: 'إذا كان الحساب مؤهلاً، فقد تم جدولة بريد تحقق جديد',
      },
      resetPassword: {
        title: 'إعادة تعيين كلمة المرور',
        description:
          'اطلب رابط استعادة كلمة المرور أو طبّق رمز الاستعادة أدناه.',
      },
      account: {
        title: 'بوابة الحساب',
        subtitle:
          'إدارة ملفك الشخصي وكلمة المرور وتطبيق المصادقة الثنائية والجلسات النشطة والتطبيقات المتصلة.',
        adminConsoleLink: 'لوحة تحكم المسؤول',
        qrApproveLink: 'اعتماد دخول QR',
        tabs: {
          profile: 'الملف الشخصي',
          security: 'الأمان و 2FA',
          sessions: 'الجلسات',
          apps: 'التطبيقات المتصلة',
        },
        profileCardTitle: 'ملف الهوية',
        profileCardDesc: 'حدّث الاسم الظاهر في بيانات OIDC التعريفية.',
        displayNameLabel: 'الاسم الظاهر',
        updateProfileButton: 'تحديث الملف',
        profileUpdatedToast: 'تم تحديث الملف الشخصي',
        passwordCardTitle: 'تغيير كلمة المرور',
        passwordCardDesc:
          'يؤدي تغيير كلمة المرور إلى إبطال جميع الجلسات الأخرى النشطة تلقائيًا.',
        currentPasswordLabel: 'كلمة المرور الحالية',
        newPasswordLabel: 'كلمة المرور الجديدة (12 حرفًا على الأقل)',
        confirmPasswordLabel: 'تأكيد كلمة المرور الجديدة',
        changePasswordButton: 'تحديث كلمة المرور',
        passwordChangedToast: 'تم تحديث كلمة المرور وإبطال الجلسات الأخرى',
        appsCardTitle: 'التطبيقات المتصلة',
        appsCardDesc: 'تطبيقات OAuth المفوضة حاليًا للوصول إلى هويتك.',
        noAppsConnected: 'لا توجد تطبيقات OAuth متصلة حاليًا.',
        revokeAppButton: 'سحب الإذن',
        appRevokedToast: 'تم سحب إذن التطبيق',
      },
      qrApprove: {
        title: 'اعتماد تسجيل الدخول عبر رمز QR',
        description:
          'راجع تفاصيل الجهاز الطالب قبل منح الوصول إلى جلسة مصادقة ممكن.',
        codeLabel: 'رمز موافقة QR',
        codePlaceholder: 'الصق رمز موافقة QR',
        inspectButton: 'جلب الطلب',
        deviceLabel: 'الجهاز الطالب',
        unknownDevice: 'جلسة متصفح',
        expiresLabel: 'ينتهي خلال',
        statusLabel: 'الحالة',
        approveButton: 'اعتماد الدخول',
        denyButton: 'رفض الطلب',
        approvedTitle: 'تم اعتماد تسجيل الدخول',
        approvedDesc: 'سيتم تسجيل دخول المتصفح الآخر تلقائيًا خلال ثوانٍ.',
        deniedTitle: 'تم رفض الطلب',
        deniedDesc: 'لم يتم إصدار أي جلسة وأُغلق طلب رمز QR.',
        signInPrompt: 'سجّل الدخول أولاً لاعتماد هذا الطلب أو رفضه.',
      },
      oidcConsent: {
        title: 'تفويض التطبيق',
        description: 'راجع الصلاحيات المطلوبة قبل العودة إلى التطبيق.',
        invalidTitle: 'طلب تفويض غير صالح',
        invalidDesc:
          'معرّف التطبيق أو رابط إعادة التوجيه أو النطاقات أو تحدي PKCE S256 غير صالح أو مفقود.',
        signedInAs: 'مسجّل الدخول باسم',
        clientRequestsAccess: (clientName) =>
          `يطلب تطبيق ${clientName} إذنًا للتحقق من هويتك.`,
        redirectTarget: 'وجهة إعادة التوجيه',
        requestedScopes: 'الصلاحيات المطلوبة',
        scopeDescriptions: {
          openid: 'التحقق من معرّف الهوية الفريد الخاص بك في مصادقة ممكن (sub)',
          profile: 'قراءة اسم العرض الخاص بك',
          email: 'قراءة بريدك الإلكتروني وحالة توثيقه',
          offline_access: 'الاحتفاظ بالوصول عبر رموز التحديث الدورية',
        },
        approveButton: 'موافقة ومتابعة',
        denyButton: 'رفض',
        approving: 'جارٍ التفويض…',
        signInToAuthorize: 'سجّل الدخول لتفويض هذا التطبيق',
      },
      oidcCallback: {
        title: 'معاينة استجابة OIDC PKCE',
        description:
          'استبدال رمز التفويض وفحص رمز الهوية RS256 والتحقق من نقطة UserInfo.',
        exchanging: 'جارٍ استبدال رمز التفويض عبر /v1/oauth/token…',
        errorTitle: 'خطأ في التفويض',
        idTokenClaims: 'بيانات رمز الهوية (ID Token Claims)',
        userInfoResponse: 'استجابة نقطة UserInfo',
        tokenSummary: 'ملخص الرموز الصادرة',
        revokeTestButton: 'إلغاء رمز الوصول / التحديث',
        revokedToast: 'تم إلغاء الرمز',
      },
    },
  },
};
