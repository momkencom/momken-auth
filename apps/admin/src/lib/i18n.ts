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
    mcp: { label: string; description: string };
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
    strongAuthRequiredTitle: string;
    strongAuthRequiredBody: string;
    passwordExpiredTitle: string;
    passwordExpiredBody: string;
    openAccountSecurityButton: string;
    openAccountPasswordButton: string;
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
      endSession: string;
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
    passkeysCountLabel: string;
    passkeysSectionLabel: string;
    noPasskeysForPrincipal: string;
    ssoSectionLabel: string;
    noSsoForPrincipal: string;
    unlinkSsoButton: string;
    unlinkSsoTitle: (provider: string) => string;
    unlinkSsoDescription: string;
    unlinkSsoConfirm: string;
    unlinkedSsoToast: (provider: string) => string;
    revokePasskeyButton: string;
    revokePasskeyConfirmTitle: string;
    revokePasskeyConfirmDesc: (name: string) => string;
    revokePasskeyConfirmButton: string;
    revokedPasskeyToast: string;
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
      consentPolicy: string;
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
    consentPolicyLabels: {
      always: string;
      remember: string;
      first_party: string;
    };
    createDialog: {
      title: string;
      description: string;
      nameLabel: string;
      namePlaceholder: string;
      typeLabel: string;
      consentPolicyLabel: string;
      consentPolicyHint: string;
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
    testM2mButton: string;
    testLogoutButton: string;
    qrButton: string;
    qrDialogTitle: (name: string) => string;
    qrDialogDesc: string;
    copyAuthorizeUrl: string;
    grantTypesLabel: string;
    clientCredentialsConfidentialHint: string;
    postLogoutRedirectsLabel: string;
    redirectsOptionalPlaceholder: string;
    m2mOnlyNoRedirects: string;
    customScopesLabel: string;
    customScopesHint: string;
    invalidCustomScopeError: (scopes: string) => string;
    scopeRequiredError: string;
    grantTypeRequiredError: string;
    m2mBench: {
      title: (name: string) => string;
      m2mTab: string;
      logoutTab: string;
      secretLabel: string;
      secretPlaceholder: string;
      secretRequiredError: string;
      scopeLabel: string;
      scopeHint: string;
      issueButton: string;
      issuingButton: string;
      issuedToast: string;
      issueFailedToast: string;
      introspectButton: string;
      introspectingButton: string;
      introspectFailedToast: string;
      revokeButton: string;
      revokingButton: string;
      revokedToast: string;
      revokeFailedToast: string;
      accessTokenLabel: string;
      decodedClaimsLabel: string;
      introspectResultLabel: string;
      logoutDescription: string;
      postLogoutUriLabel: string;
      stateLabel: string;
      idTokenHintLabel: string;
      logoutUrlLabel: string;
      openLogoutPageButton: string;
    };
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
    grantTypes: {
      authorization_code: string;
      client_credentials: string;
    };
    m2mServicePrincipal: string;
    expiredLabel: string;
    expiresPrefix: string;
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
      lastActive: string;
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
    signOutAllButton: string;
    signOutAllDialog: {
      title: string;
      description: string;
      confirm: string;
      submitting: string;
      successToast: (count: number) => string;
      failedToast: string;
    };
    policyCard: {
      title: string;
      description: string;
      requireAdminStrongAuthLabel: string;
      requireAdminStrongAuthHint: string;
      selfLockoutHint: string;
      enabledToast: string;
      disabledToast: string;
      updateFailedToast: string;
      lastUpdatedPrefix: string;
      neverUpdated: string;
      sessionSectionTitle: string;
      sessionAbsoluteTtlLabel: string;
      sessionAbsoluteTtlHint: string;
      sessionIdleTimeoutLabel: string;
      sessionIdleTimeoutHint: string;
      maxConcurrentSessionsLabel: string;
      maxConcurrentSessionsHint: string;
      stepUpTtlLabel: string;
      stepUpTtlHint: string;
      passwordSectionTitle: string;
      passwordSectionHint: string;
      passwordMinLengthLabel: string;
      passwordMinLengthHint: string;
      passwordMinUniqueCharsLabel: string;
      passwordMinUniqueCharsHint: string;
      passwordMaxConsecutiveCharsLabel: string;
      passwordMaxConsecutiveCharsHint: string;
      passwordRequireUppercase: string;
      passwordRequireLowercase: string;
      passwordRequireNumber: string;
      passwordRequireSymbol: string;
      passwordDisallowUserInfo: string;
      passwordDisallowUserInfoHint: string;
      passwordDisallowCommon: string;
      passwordDisallowCommonHint: string;
      expirationSectionTitle: string;
      expirationSectionHint: string;
      passwordMaxAgeDaysLabel: string;
      passwordMaxAgeDaysHint: string;
      passwordMinAgeHoursLabel: string;
      passwordMinAgeHoursHint: string;
      passwordResetTtlMinutesLabel: string;
      passwordResetTtlMinutesHint: string;
      emailVerificationTtlHoursLabel: string;
      emailVerificationTtlHoursHint: string;
      historySectionTitle: string;
      historySectionHint: string;
      passwordHistoryCountLabel: string;
      passwordHistoryCountHint: string;
      policyPreviewTitle: string;
      policyTesterLabel: string;
      policyTesterPlaceholder: string;
      policyTesterPass: string;
      policyTesterFail: string;
      idleExceedsAbsoluteError: string;
      uniqueExceedsMinLengthError: string;
      minAgeExceedsMaxAgeError: string;
      saveButton: string;
      savingButton: string;
      savedToast: string;
      resetDefaultsButton: string;
      stepUpTitle: string;
      stepUpDescription: string;
      stepUpReadyBadge: (time: string) => string;
      stepUpWithSsoButton: (provider: string) => string;
      stepUpWithPasskeyButton: string;
      stepUpVerifying: string;
      stepUpSuccessToast: string;
      stepUpFailedToast: string;
      stepUpPopupBlocked: string;
      stepUpOrUsePassword: string;
      stepUpNoMethodHint: string;
      passwordHintSummary: (minLength: number, extras: string[]) => string;
      passwordRuleUppercaseShort: string;
      passwordRuleLowercaseShort: string;
      passwordRuleNumberShort: string;
      passwordRuleSymbolShort: string;
      passwordRuleUniqueShort: (count: number) => string;
      passwordRuleMaxConsecutiveShort: (count: number) => string;
      passwordRuleNoUserInfoShort: string;
      passwordRuleNoCommonShort: string;
      passwordRuleHistoryShort: (count: number) => string;
      passwordUniqueError: (count: number) => string;
      passwordMaxConsecutiveError: (count: number) => string;
      passwordUserInfoError: string;
      passwordCommonError: string;
      passwordPolicyError: (minLength: number, extras: string[]) => string;
      currentPasswordHint: string;
    };
    sso: {
      googleLabel: string;
      githubLabel: string;
      continueWithGoogle: string;
      continueWithGitHub: string;
      connecting: string;
      popupBlocked: string;
      authFailed: string;
      adminCardTitle: string;
      adminCardDescription: string;
      callbackUrlLabel: string;
      callbackUrlCopyLabel: string;
      enabledLabel: string;
      configuredLabel: string;
      notConfiguredLabel: string;
      clientIdLabel: string;
      clientSecretLabel: string;
      secretConfiguredPlaceholder: string;
      secretUnsetPlaceholder: string;
      secretSourceDb: string;
      secretSourceEnv: string;
      secretSourceNone: string;
      clearSecretButton: string;
      allowedDomainsLabel: string;
      allowedDomainsPlaceholder: string;
      allowedDomainsHint: string;
      saveButton: string;
      savingButton: string;
      savedToast: (provider: string) => string;
      saveFailedToast: string;
      connectedTitle: string;
      connectedDescription: string;
      notConnected: string;
      connectButton: string;
      disconnectButton: string;
      connectedToast: (provider: string) => string;
      disconnectedToast: (provider: string) => string;
      disconnectFailedToast: string;
      disconnectTitle: (provider: string) => string;
      disconnectDescription: string;
      confirmDisconnect: string;
      linkedSincePrefix: string;
      lastUsedPrefix: string;
      autoLinkedToast: (provider: string) => string;
      diagnosticsButton: string;
      diagnosticsTitle: (provider: string) => string;
      diagnosticsDescription: string;
      diagnosticsLoading: string;
      diagnosticsFailed: string;
      diagnosticsChecksTitle: string;
      diagnosticsMetricsLinked: string;
      diagnosticsMetricsLogins: string;
      diagnosticsMetricsDenied: string;
      diagnosticsProtocolTitle: string;
      diagnosticsAuthorizeEndpoint: string;
      diagnosticsTokenEndpoint: string;
      diagnosticsScopesLabel: string;
      diagnosticsPkceLabel: string;
      diagnosticsPkceEnabled: string;
      diagnosticsPkceOptional: string;
      diagnosticsPreviewTitle: string;
      diagnosticsPreviewCopyLabel: string;
      diagnosticsParamsTitle: string;
      diagnosticsNoClientId: string;
      launchTestButton: string;
      testingButton: string;
      testSuccessToast: (provider: string) => string;
      testDisabledHint: string;
    };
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
      renameButton: string;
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
        quickEnrollButton: string;
        quickStatusTitle: string;
        quickStatusEmpty: string;
        quickStatusCount: (count: number) => string;
        quickBiometricReady: string;
        quickBiometricUnavailable: string;
        authenticatorLabel: string;
        authenticatorPlatformTitle: string;
        authenticatorPlatformDesc: string;
        authenticatorCrossTitle: string;
        authenticatorCrossDesc: string;
        authenticatorAnyTitle: string;
        authenticatorAnyDesc: string;
        suggestedLabels: string;
        nameLabel: string;
        namePlaceholder: string;
        currentPasswordLabel: string;
        passwordMinHint: string;
        submit: string;
        registering: string;
        stepVerifyPassword: string;
        stepVerifyIdentity: string;
        stepBiometricPrompt: string;
        stepSaveCredential: string;
        ceremonyTitle: string;
        ceremonyHint: string;
        successTitle: string;
        successDescription: (name: string) => string;
        addAnotherButton: string;
        doneButton: string;
        successToast: string;
        failedToast: string;
      };
      renameDialog: {
        title: string;
        description: string;
        nameLabel: string;
        submit: string;
        saving: string;
        successToast: string;
        failedToast: string;
      };
      removeDialog: {
        title: string;
        description: (name: string) => string;
        stepUpDescription: (name: string) => string;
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
      passwordExpiredBannerTitle: string;
      passwordExpiredBannerDesc: string;
      passwordLastChangedLabel: string;
      passwordExpiresAtLabel: string;
      passwordNeverExpires: string;
      passwordHistoryNotice: (count: number) => string;
      passwordMinAgeNotice: (hours: number) => string;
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
      continuingTitle: (clientName: string) => string;
      continuingDesc: string;
      rememberNote: string;
      newScopeTag: string;
      expandedAccessNote: string;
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
    oidcLogout: {
      title: string;
      description: string;
      clientDescription: (clientName: string) => string;
      invalidTitle: string;
      invalidDesc: string;
      signedInAs: string;
      returnTargetLabel: string;
      confirmButton: string;
      confirmingButton: string;
      staySignedInButton: string;
      loggedOutTitle: string;
      loggedOutDesc: string;
      noSessionTitle: string;
      noSessionDesc: string;
      continueReturnButton: string;
      accountPortalButton: string;
      failedToast: string;
    };
  };
  mcp: {
    stats: {
      serverStatus: string;
      runtimeHealth: string;
      enabledTools: string;
      activeTokens: string;
      runtimeOnline: string;
      runtimeOffline: string;
      runtimeTransportSub: string;
      toolsSub: (total: number) => string;
      tokensSub: (revoked: number) => string;
      enabledSub: string;
      disabledSub: string;
    };
    settingsCard: {
      title: string;
      description: string;
      endpointLabel: string;
      endpointCopyLabel: string;
      enabledLabel: string;
      enabledHint: string;
      anonymousLabel: string;
      anonymousHint: string;
      originsLabel: string;
      originsPlaceholder: string;
      originsHint: string;
      saveButton: string;
      savingButton: string;
      savedToast: string;
      saveFailedToast: string;
    };
    connectCard: {
      title: string;
      description: string;
      tabs: {
        claude: string;
        cursor: string;
        curl: string;
      };
      copyLabel: string;
    };
    tokensCard: {
      title: string;
      description: string;
      issueButton: string;
      emptyTitle: string;
      emptyDescription: string;
      columns: {
        name: string;
        prefix: string;
        owner: string;
        scopes: string;
        lastUsed: string;
        status: string;
        action: string;
      };
      neverUsed: string;
      revokedLabel: string;
      expiredLabel: string;
      activeLabel: string;
      revokeButton: string;
      createDialog: {
        title: string;
        description: string;
        nameLabel: string;
        namePlaceholder: string;
        ownerLabel: string;
        scopesLabel: string;
        expiryLabel: string;
        expiryNever: string;
        expiry7d: string;
        expiry30d: string;
        expiry90d: string;
        expiry365d: string;
        submit: string;
        submitting: string;
        scopeRequiredError: string;
        createdToast: string;
        failedToast: string;
      };
      revealDialog: {
        title: string;
        description: string;
        tokenLabel: string;
        copyLabel: string;
      };
      revokeDialog: {
        title: string;
        description: (name: string) => string;
        confirm: string;
        revoking: string;
        successToast: string;
        failedToast: string;
      };
    };
    toolsCard: {
      title: string;
      description: string;
      searchPlaceholder: string;
      columns: {
        tool: string;
        scope: string;
        safety: string;
        status: string;
      };
      readOnlyLabel: string;
      mutationLabel: string;
      destructiveLabel: string;
      toggleToast: (name: string, enabled: boolean) => string;
      scopeToast: (name: string, scope: string) => string;
      updateFailedToast: string;
    };
    testBench: {
      title: string;
      description: string;
      toolLabel: string;
      argumentsLabel: string;
      runButton: string;
      runningButton: string;
      invalidJsonError: string;
      resultLabel: (durationMs: number) => string;
      failedToast: string;
    };
    resourcesCard: {
      title: string;
      description: string;
    };
    invocationsCard: {
      title: string;
      description: string;
      emptyTitle: string;
      emptyDescription: string;
      columns: {
        occurred: string;
        tool: string;
        caller: string;
        outcome: string;
        duration: string;
      };
      adminConsoleCaller: string;
      outcomeDenied: string;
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
      mcp: {
        label: 'MCP Server',
        description:
          'Manage standalone MCP server transport, scoped access tokens, tool governance, and agent invocation audits.',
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
      strongAuthRequiredTitle: 'MFA or Passkey Required',
      strongAuthRequiredBody:
        'Your organization requires administrator accounts to enroll either an authenticator app (TOTP) or a WebAuthn passkey before accessing the Admin Console.',
      passwordExpiredTitle: 'Password Rotation Required',
      passwordExpiredBody:
        'Your password has expired under your organization’s security policy. Update your password in the Account Portal before continuing to the Admin Console.',
      openAccountSecurityButton: 'Go to Account Security',
      openAccountPasswordButton: 'Update Password in Account Portal',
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
        endSession: 'End Session Endpoint (Logout)',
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
      passkeysCountLabel: 'Registered Passkeys',
      passkeysSectionLabel: 'Passkeys',
      noPasskeysForPrincipal: 'No passkeys registered for this principal.',
      ssoSectionLabel: 'Connected SSO identities',
      noSsoForPrincipal: 'No upstream SSO accounts linked.',
      unlinkSsoButton: 'Disconnect',
      unlinkSsoTitle: (provider) => `Disconnect ${provider}?`,
      unlinkSsoDescription:
        'This principal will no longer be able to sign in with this external SSO account until linked again. They must retain a password, passkey, or another provider.',
      unlinkSsoConfirm: 'Disconnect',
      unlinkedSsoToast: (provider) => `Disconnected ${provider} identity`,
      revokePasskeyButton: 'Revoke',
      revokePasskeyConfirmTitle: 'Revoke user passkey?',
      revokePasskeyConfirmDesc: (name) =>
        `Remove "${name}" from this account immediately. The user will no longer be able to sign in with it.`,
      revokePasskeyConfirmButton: 'Revoke Passkey',
      revokedPasskeyToast: 'Principal passkey revoked',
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
        consentPolicy: 'Consent',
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
      consentPolicyLabels: {
        always: 'Always prompt',
        remember: 'Remember approval',
        first_party: 'First-party (silent)',
      },
      createDialog: {
        title: 'Register OAuth 2.0 Client',
        description:
          'Wildcards in redirect URIs are blocked. HTTPS is required except for localhost development.',
        nameLabel: 'Application name',
        namePlaceholder: 'Momken Customer Portal',
        typeLabel: 'Client authentication type',
        consentPolicyLabel: 'Consent policy',
        consentPolicyHint:
          'Choose whether users see a consent prompt every time, only once per scope set, or skip it for trusted first-party apps. prompt=consent always forces a prompt.',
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
      testM2mButton: 'Test M2M',
      testLogoutButton: 'Test Logout',
      qrButton: 'QR',
      qrDialogTitle: (name) => `Sign-in QR for ${name}`,
      qrDialogDesc:
        'Scan or share this OIDC authorization QR link to launch a PKCE flow for this application.',
      copyAuthorizeUrl: 'Authorize URL',
      grantTypesLabel: 'Allowed OAuth 2.0 grant types',
      clientCredentialsConfidentialHint:
        'Switch client type to Confidential to enable client_credentials M2M tokens.',
      postLogoutRedirectsLabel:
        'Allowlisted post-logout redirect URIs (one per line)',
      redirectsOptionalPlaceholder:
        'Optional when authorization_code is disabled',
      m2mOnlyNoRedirects: 'M2M only (no browser redirects)',
      customScopesLabel: 'Custom API scopes (space or comma-separated)',
      customScopesHint:
        'Letters, numbers, ., _, :, /, and - only (up to 64 chars per scope).',
      invalidCustomScopeError: (scopes) =>
        `Invalid custom scope format: ${scopes}`,
      scopeRequiredError: 'Configure at least one allowed scope',
      grantTypeRequiredError: 'Select at least one grant type',
      m2mBench: {
        title: (name) => `Token & Logout Bench — ${name}`,
        m2mTab: 'M2M Client Credentials',
        logoutTab: 'OIDC RP Logout',
        secretLabel: 'Client Secret',
        secretPlaceholder: 'Paste confidential client secret',
        secretRequiredError: 'Enter the client secret to mint an M2M token',
        scopeLabel: 'Requested scope(s)',
        scopeHint:
          'Leave blank to request all non-OIDC allowed scopes, or specify a subset such as api:read.',
        issueButton: 'Request M2M Token',
        issuingButton: 'Requesting…',
        issuedToast: 'M2M access token issued',
        issueFailedToast: 'Failed to request M2M token',
        introspectButton: 'Introspect Token',
        introspectingButton: 'Introspecting…',
        introspectFailedToast: 'Failed to introspect token',
        revokeButton: 'Revoke Token',
        revokingButton: 'Revoking…',
        revokedToast: 'M2M token revoked',
        revokeFailedToast: 'Failed to revoke M2M token',
        accessTokenLabel: 'RS256 Access Token',
        decodedClaimsLabel: 'Decoded JWT Payload',
        introspectResultLabel: 'Introspection Response',
        logoutDescription:
          'Preview or launch OIDC RP-Initiated Logout (end_session_endpoint) for this client.',
        postLogoutUriLabel: 'post_logout_redirect_uri',
        stateLabel: 'state (optional)',
        idTokenHintLabel: 'id_token_hint (optional)',
        logoutUrlLabel: 'End Session Endpoint URL',
        openLogoutPageButton: 'Open Logout Confirmation',
      },
    },
    grants: {
      title: 'Active OAuth Grants',
      description:
        'Inspect active authorization code token families and M2M client credentials tokens across applications.',
      searchPlaceholder: 'Search client, user, grant type, or scopes…',
      emptyTitle: 'No OAuth grants issued yet',
      emptyDescription:
        'User sign-in authorizations and M2M client credentials tokens appear here once issued.',
      columns: {
        client: 'Application',
        principal: 'Subject',
        scopes: 'Granted Scopes',
        status: 'Status',
        issued: 'Issued',
        action: 'Action',
      },
      grantTypes: {
        authorization_code: 'User OIDC Grant',
        client_credentials: 'M2M Client Credentials',
      },
      m2mServicePrincipal: 'Service Client (M2M)',
      expiredLabel: 'Expired',
      expiresPrefix: 'Expires',
      revokedLabel: 'Revoked',
      revokeButton: 'Revoke',
      revokeTitle: 'Revoke OAuth token grant?',
      revokeDesc: (clientName, identity) =>
        `Revoking this grant immediately invalidates associated tokens for ${identity} on ${clientName}.`,
      revoking: 'Revoking…',
      confirmRevoke: 'Revoke Grant',
      revokedToast: 'OAuth grant revoked',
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
        lastActive: 'Last Active',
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
      signOutAllButton: 'Sign out of all devices',
      signOutAllDialog: {
        title: 'Sign out of all devices?',
        description:
          'This immediately revokes every active browser session for your account, including this one. You will need to sign in again.',
        confirm: 'Sign out everywhere',
        submitting: 'Signing out…',
        successToast: (count) => `Signed out of ${count} active session(s)`,
        failedToast: 'Failed to revoke all sessions',
      },
      policyCard: {
        title: 'Security, Session & Password Policies',
        description:
          'Configure strong authentication enforcement, session lifetimes, concurrency limits, step-up freshness, and password rules.',
        requireAdminStrongAuthLabel:
          'Require MFA or passkey for administrators',
        requireAdminStrongAuthHint:
          'When enabled, administrators must enroll either TOTP or a WebAuthn passkey before accessing the Admin Console.',
        selfLockoutHint:
          'Enroll TOTP or register a passkey on your own account before enabling this policy.',
        enabledToast: 'Administrator MFA/passkey enforcement enabled',
        disabledToast: 'Administrator MFA/passkey enforcement disabled',
        updateFailedToast: 'Failed to update security policy',
        lastUpdatedPrefix: 'Last updated',
        neverUpdated: 'Default (not modified yet)',
        sessionSectionTitle: 'Session Policy',
        sessionAbsoluteTtlLabel: 'Maximum session lifetime (hours)',
        sessionAbsoluteTtlHint: 'Between 5 minutes and 30 days.',
        sessionIdleTimeoutLabel: 'Idle timeout (minutes)',
        sessionIdleTimeoutHint: 'Must not exceed maximum session lifetime.',
        maxConcurrentSessionsLabel: 'Max concurrent sessions per user',
        maxConcurrentSessionsHint: '0 means unlimited. Oldest sessions are revoked.',
        stepUpTtlLabel: 'Step-up freshness window (minutes)',
        stepUpTtlHint: 'How long SSO or passkey verification stays valid for sensitive actions.',
        passwordSectionTitle: 'Password Strength Rules',
        passwordSectionHint:
          'Configure length, character classes, character diversity, consecutive repetition limits, and weak-password protections.',
        passwordMinLengthLabel: 'Minimum length',
        passwordMinLengthHint: '8–128 characters.',
        passwordMinUniqueCharsLabel: 'Min unique characters',
        passwordMinUniqueCharsHint: '0 = off, up to 32 (≤ min length).',
        passwordMaxConsecutiveCharsLabel: 'Max repeated chars',
        passwordMaxConsecutiveCharsHint: '0 = off, max identical run (1–16).',
        passwordRequireUppercase: 'Require uppercase letter (A–Z)',
        passwordRequireLowercase: 'Require lowercase letter (a–z)',
        passwordRequireNumber: 'Require number (0–9)',
        passwordRequireSymbol: 'Require symbol (!@#$…)',
        passwordDisallowUserInfo: 'Reject personal info (email or display name)',
        passwordDisallowUserInfoHint:
          'Prevents passwords containing the user email local-part or display name.',
        passwordDisallowCommon: 'Reject common & breached passwords',
        passwordDisallowCommonHint:
          'Blocks widely known weak passwords and predictable keyboard patterns.',
        expirationSectionTitle: 'Expiration Intervals',
        expirationSectionHint:
          'Control password rotation windows, cooldowns, and email link lifetimes.',
        passwordMaxAgeDaysLabel: 'Password expiration (days)',
        passwordMaxAgeDaysHint: '0 = never expires. Up to 3,650 days.',
        passwordMinAgeHoursLabel: 'Minimum password age (hours)',
        passwordMinAgeHoursHint: '0 = no cooldown between changes (0–720h).',
        passwordResetTtlMinutesLabel: 'Reset link lifetime (minutes)',
        passwordResetTtlMinutesHint: 'Between 5 minutes and 24 hours (1,440 min).',
        emailVerificationTtlHoursLabel: 'Verification link lifetime (hours)',
        emailVerificationTtlHoursHint: 'Between 0.25 hours (15 min) and 168 hours (7 days).',
        historySectionTitle: 'Password History & Reuse Restrictions',
        historySectionHint:
          'Prevent users from cycling back to previously used passwords during password updates or resets.',
        passwordHistoryCountLabel: 'Password history depth (previous passwords)',
        passwordHistoryCountHint:
          '0 = disabled. Set 1–24 to block reusing any of the last N passwords.',
        policyPreviewTitle: 'Effective Password Policy Preview',
        policyTesterLabel: 'Test a sample password against draft rules',
        policyTesterPlaceholder: 'Enter sample password to preview rules…',
        policyTesterPass: 'Meets all configured password rules',
        policyTesterFail: 'Blocked by draft policy',
        idleExceedsAbsoluteError:
          'Idle timeout cannot exceed maximum session lifetime.',
        uniqueExceedsMinLengthError:
          'Minimum unique characters cannot exceed password minimum length.',
        minAgeExceedsMaxAgeError:
          'Minimum password age cooldown must be shorter than password expiration interval.',
        saveButton: 'Save Policy',
        savingButton: 'Saving…',
        savedToast: 'Security policy saved',
        resetDefaultsButton: 'Reset changes',
        stepUpTitle: 'Identity verification required',
        stepUpDescription:
          'Verify your identity using a linked SSO provider or an existing passkey before completing this sensitive action.',
        stepUpReadyBadge: (time) => `Verified until ${time}`,
        stepUpWithSsoButton: (provider) => `Verify with ${provider}`,
        stepUpWithPasskeyButton: 'Verify with passkey',
        stepUpVerifying: 'Verifying…',
        stepUpSuccessToast: 'Identity verified',
        stepUpFailedToast: 'Identity verification failed',
        stepUpPopupBlocked:
          'Allow popups for this site to verify with SSO.',
        stepUpOrUsePassword: 'Or confirm with your password',
        stepUpNoMethodHint:
          'Link an SSO account or set a password to verify sensitive changes.',
        passwordHintSummary: (minLength, extras) =>
          extras.length > 0
            ? `Minimum ${minLength} characters · ${extras.join(' · ')}`
            : `Minimum ${minLength} characters`,
        passwordRuleUppercaseShort: 'uppercase',
        passwordRuleLowercaseShort: 'lowercase',
        passwordRuleNumberShort: 'number',
        passwordRuleSymbolShort: 'symbol',
        passwordRuleUniqueShort: (count) => `${count}+ unique chars`,
        passwordRuleMaxConsecutiveShort: (count) => `max ${count} repeated`,
        passwordRuleNoUserInfoShort: 'no email/name',
        passwordRuleNoCommonShort: 'no common passwords',
        passwordRuleHistoryShort: (count) => `cannot reuse last ${count}`,
        passwordUniqueError: (count) =>
          `Password must include at least ${count} distinct characters`,
        passwordMaxConsecutiveError: (count) =>
          `Password must not contain more than ${count} identical consecutive characters`,
        passwordUserInfoError:
          'Password must not contain your email address or display name',
        passwordCommonError:
          'Password is too common or predictable; choose a stronger password',
        passwordPolicyError: (minLength, extras) =>
          extras.length > 0
            ? `Password must be at least ${minLength} characters and include: ${extras.join(', ')}`
            : `Password must be at least ${minLength} characters`,
        currentPasswordHint: 'Confirm your current account password.',
      },
      sso: {
        googleLabel: 'Google',
        githubLabel: 'GitHub',
        continueWithGoogle: 'Continue with Google',
        continueWithGitHub: 'Continue with GitHub',
        connecting: 'Connecting…',
        popupBlocked:
          'Please allow popups for this site to continue with SSO.',
        authFailed: 'Single sign-on could not be completed.',
        adminCardTitle: 'Single Sign-On Providers',
        adminCardDescription:
          'Configure upstream OAuth 2.0 providers so users can sign in with Google or GitHub. Secrets are encrypted at rest with AES-256-GCM.',
        callbackUrlLabel: 'Authorized redirect URI',
        callbackUrlCopyLabel: 'Redirect URI',
        enabledLabel: 'Enabled',
        configuredLabel: 'Configured',
        notConfiguredLabel: 'Needs credentials',
        clientIdLabel: 'Client ID',
        clientSecretLabel: 'Client secret',
        secretConfiguredPlaceholder: 'Configured — enter a new value to rotate',
        secretUnsetPlaceholder: 'Enter OAuth client secret',
        secretSourceDb: 'Stored in database',
        secretSourceEnv: 'From environment',
        secretSourceNone: 'Not configured',
        clearSecretButton: 'Clear saved secret',
        allowedDomainsLabel: 'Allowed email domains',
        allowedDomainsPlaceholder: 'example.com, corp.example',
        allowedDomainsHint:
          'Optional comma-separated list. Leave blank to allow any verified email.',
        saveButton: 'Save changes',
        savingButton: 'Saving…',
        savedToast: (provider) => `${provider} SSO settings saved`,
        saveFailedToast: 'Failed to save SSO provider settings',
        connectedTitle: 'Connected accounts',
        connectedDescription:
          'Link Google or GitHub for one-click sign-in to your account.',
        notConnected: 'Not connected',
        connectButton: 'Connect',
        disconnectButton: 'Disconnect',
        connectedToast: (provider) => `${provider} account connected`,
        disconnectedToast: (provider) => `${provider} account disconnected`,
        disconnectFailedToast: 'Could not disconnect provider',
        disconnectTitle: (provider) => `Disconnect ${provider}?`,
        disconnectDescription:
          'You will no longer be able to sign in with this external account until you connect it again.',
        confirmDisconnect: 'Disconnect',
        linkedSincePrefix: 'Linked',
        lastUsedPrefix: 'Last used',
        autoLinkedToast: (provider) =>
          `${provider} has been linked to your existing verified account.`,
        diagnosticsButton: 'Diagnostics & Test',
        diagnosticsTitle: (provider) => `${provider} SSO Diagnostics`,
        diagnosticsDescription:
          'Verify provider readiness, inspect exact OAuth parameters, and launch a live link test.',
        diagnosticsLoading: 'Running configuration diagnostics…',
        diagnosticsFailed: 'Failed to load SSO diagnostics',
        diagnosticsChecksTitle: 'Readiness checks',
        diagnosticsMetricsLinked: 'Linked accounts',
        diagnosticsMetricsLogins: 'Sign-ins (24h)',
        diagnosticsMetricsDenied: 'Denied (24h)',
        diagnosticsProtocolTitle: 'Protocol endpoints',
        diagnosticsAuthorizeEndpoint: 'Authorize URL',
        diagnosticsTokenEndpoint: 'Token URL',
        diagnosticsScopesLabel: 'Scopes',
        diagnosticsPkceLabel: 'PKCE',
        diagnosticsPkceEnabled: 'Required (S256)',
        diagnosticsPkceOptional: 'State + secret only',
        diagnosticsPreviewTitle: 'Preview authorize URL',
        diagnosticsPreviewCopyLabel: 'Preview authorize URL',
        diagnosticsParamsTitle: 'Authorize query parameters',
        diagnosticsNoClientId:
          'Enter and save a Client ID to preview the authorize URL and parameters.',
        launchTestButton: 'Launch live link test',
        testingButton: 'Opening popup…',
        testSuccessToast: (provider) =>
          `Live ${provider} link test succeeded`,
        testDisabledHint:
          'Enable and save both Client ID and Client Secret to run a live popup test.',
      },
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
        renameButton: 'Rename',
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
          title: 'Enroll a Passkey',
          description:
            'Confirm your password, choose an authenticator, and complete biometric or security-key verification on your device.',
          quickEnrollButton: 'Enroll Passkey',
          quickStatusTitle: 'Passkeys & Biometrics',
          quickStatusEmpty: 'No passkeys enrolled yet — add one for passwordless sign-in.',
          quickStatusCount: (count) =>
            count === 1
              ? '1 passkey enrolled for biometric sign-in.'
              : `${count} passkeys enrolled for biometric sign-in.`,
          quickBiometricReady: 'Device biometrics available',
          quickBiometricUnavailable: 'Use a security key or phone',
          authenticatorLabel: 'Authenticator type',
          authenticatorPlatformTitle: 'This device',
          authenticatorPlatformDesc: 'Touch ID, Face ID, or Windows Hello',
          authenticatorCrossTitle: 'Security key',
          authenticatorCrossDesc: 'YubiKey, USB, NFC, or phone',
          authenticatorAnyTitle: 'Any',
          authenticatorAnyDesc: 'Let browser choose',
          suggestedLabels: 'Quick labels',
          nameLabel: 'Passkey label',
          namePlaceholder: 'e.g. MacBook Touch ID, YubiKey 5',
          currentPasswordLabel: 'Current password',
          passwordMinHint: 'Confirm your password (minimum 12 characters).',
          submit: 'Verify & Enroll Passkey',
          registering: 'Waiting for biometric prompt…',
          stepVerifyPassword: 'Verify account password',
          stepVerifyIdentity: 'Verify account identity',
          stepBiometricPrompt: 'Complete biometric or key prompt',
          stepSaveCredential: 'Save passkey credential',
          ceremonyTitle: 'Complete verification on your device',
          ceremonyHint:
            'Approve the browser prompt using Touch ID, Face ID, Windows Hello, or your security key.',
          successTitle: 'Passkey Enrolled',
          successDescription: (name) =>
            `"${name}" is now registered and ready for phishing-resistant biometric sign-in.`,
          addAnotherButton: 'Enroll Another',
          doneButton: 'Done',
          successToast: 'Passkey registered successfully',
          failedToast: 'Failed to register passkey',
        },
        renameDialog: {
          title: 'Rename Passkey',
          description:
            'Update the display label for this registered passkey (1–80 characters).',
          nameLabel: 'Passkey label',
          submit: 'Save Label',
          saving: 'Saving…',
          successToast: 'Passkey label updated',
          failedToast: 'Failed to rename passkey',
        },
        removeDialog: {
          title: 'Remove passkey?',
          description: (name) =>
            `Confirm your current password to remove "${name}". You will no longer be able to sign in with it.`,
          stepUpDescription: (name) =>
            `Confirm your identity to remove "${name}". You will no longer be able to sign in with it.`,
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
        passwordExpiredBannerTitle: 'Your password has expired',
        passwordExpiredBannerDesc:
          'Update your password below to restore full access across connected applications and administrative tools.',
        passwordLastChangedLabel: 'Last changed',
        passwordExpiresAtLabel: 'Expires',
        passwordNeverExpires: 'Does not expire',
        passwordHistoryNotice: (count) =>
          `Cannot reuse any of your last ${count} password(s).`,
        passwordMinAgeNotice: (hours) =>
          `Password changes have a ${hours}-hour cooldown between updates.`,
        currentPasswordLabel: 'Current password',
        newPasswordLabel: 'New password',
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
        continuingTitle: (clientName) => `Continuing to ${clientName}`,
        continuingDesc: 'Redirecting you back with your authorization code…',
        rememberNote:
          'Your approval will be remembered until you revoke access or the app requests new permissions.',
        newScopeTag: 'New',
        expandedAccessNote:
          'This application is requesting additional permissions beyond what you previously approved.',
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
      oidcLogout: {
        title: 'Sign out of Momken Auth?',
        description:
          'Confirm signing out of your active identity session before continuing.',
        clientDescription: (clientName) =>
          `${clientName} requested to end your Momken Auth session.`,
        invalidTitle: 'Invalid Logout Request',
        invalidDesc:
          'The id_token_hint or post_logout_redirect_uri parameter could not be validated.',
        signedInAs: 'Currently signed in as',
        returnTargetLabel: 'After signing out, return to',
        confirmButton: 'Sign Out',
        confirmingButton: 'Signing Out…',
        staySignedInButton: 'Stay Signed In',
        loggedOutTitle: 'You are signed out',
        loggedOutDesc:
          'Your Momken Auth browser session has been closed cleanly.',
        noSessionTitle: 'No active session',
        noSessionDesc: 'You are already signed out of Momken Auth.',
        continueReturnButton: 'Continue to Application',
        accountPortalButton: 'Account Portal',
        failedToast: 'Unable to complete sign out',
      },
    },
    mcp: {
      stats: {
        serverStatus: 'MCP Gateway',
        runtimeHealth: 'Runtime',
        enabledTools: 'Enabled Tools',
        activeTokens: 'Active Tokens',
        runtimeOnline: 'Online',
        runtimeOffline: 'Unreachable',
        runtimeTransportSub: 'Streamable HTTP · /mcp',
        toolsSub: (total) => `${total} governed tools registered`,
        tokensSub: (revoked) => `${revoked} revoked`,
        enabledSub: 'Accepting agent tool & resource requests',
        disabledSub: 'All MCP traffic blocked by policy',
      },
      settingsCard: {
        title: 'Server Transport & Origin Policy',
        description:
          'Control gateway availability, anonymous discovery metadata, and allowlisted browser origins for Streamable HTTP clients.',
        endpointLabel: 'Streamable HTTP Endpoint',
        endpointCopyLabel: 'MCP Endpoint URL',
        enabledLabel: 'Enable MCP Server',
        enabledHint:
          'Allows scoped MCP tokens and the apps/mcp runtime to execute tools and read identity resources.',
        anonymousLabel: 'Allow Anonymous Tool Discovery',
        anonymousHint:
          'Permit unauthenticated tools/list discovery before Bearer authentication. Tool calls always require a valid token.',
        originsLabel: 'Allowed Browser Origins (one HTTPS or localhost origin per line)',
        originsPlaceholder: 'https://inspector.example.com',
        originsHint: 'Wildcards are rejected. Requests without an Origin header (CLI/IDE clients) remain permitted.',
        saveButton: 'Save Policy',
        savingButton: 'Saving…',
        savedToast: 'MCP server policy updated',
        saveFailedToast: 'Failed to update MCP server policy',
      },
      connectCard: {
        title: 'Client Connection Snippets',
        description:
          'Connect Claude Desktop, Cursor, or any MCP-compatible agent over Streamable HTTP or stdio.',
        tabs: {
          claude: 'Claude Desktop',
          cursor: 'Cursor',
          curl: 'cURL Ping',
        },
        copyLabel: 'MCP Client Config',
      },
      tokensCard: {
        title: 'Scoped MCP Access Tokens',
        description:
          'SHA-256 hashed Bearer tokens authorizing AI agents and IDE integrations to query or administer Momken Auth.',
        issueButton: 'Issue Token',
        emptyTitle: 'No MCP access tokens issued',
        emptyDescription:
          'Issue a scoped Bearer token to authenticate Claude, Cursor, or automated agents against /mcp.',
        columns: {
          name: 'Token Name',
          prefix: 'Prefix',
          owner: 'Bound Principal',
          scopes: 'Scopes',
          lastUsed: 'Last Used',
          status: 'Status',
          action: 'Action',
        },
        neverUsed: 'Never',
        revokedLabel: 'Revoked',
        expiredLabel: 'Expired',
        activeLabel: 'Active',
        revokeButton: 'Revoke',
        createDialog: {
          title: 'Issue MCP Access Token',
          description:
            'Only administrators can hold mutating scopes (mcp:principals, mcp:clients, mcp:audit, mcp:admin). Raw secrets are shown once.',
          nameLabel: 'Token label',
          namePlaceholder: 'Claude Desktop Admin',
          ownerLabel: 'Bound principal',
          scopesLabel: 'Granted MCP scopes',
          expiryLabel: 'Expiration',
          expiryNever: 'No automatic expiration',
          expiry7d: '7 days',
          expiry30d: '30 days',
          expiry90d: '90 days',
          expiry365d: '1 year',
          submit: 'Issue Token',
          submitting: 'Issuing…',
          scopeRequiredError: 'Select at least one MCP scope',
          createdToast: 'MCP access token issued',
          failedToast: 'Failed to issue MCP access token',
        },
        revealDialog: {
          title: 'MCP Access Token Issued',
          description:
            'Copy this Bearer token now. It is stored as an irreversible SHA-256 digest and cannot be retrieved again.',
          tokenLabel: 'Bearer Token (one-time reveal)',
          copyLabel: 'MCP Bearer Token',
        },
        revokeDialog: {
          title: 'Revoke MCP access token?',
          description: (name) =>
            `Revoking "${name}" immediately rejects all agent requests presenting this token.`,
          confirm: 'Revoke Token',
          revoking: 'Revoking…',
          successToast: 'MCP access token revoked',
          failedToast: 'Failed to revoke MCP access token',
        },
      },
      toolsCard: {
        title: 'Tool Governance Catalog',
        description:
          'Enable or disable individual MCP tools and enforce the minimum required scope.',
        searchPlaceholder: 'Filter tools or scopes…',
        columns: {
          tool: 'Tool',
          scope: 'Required Scope',
          safety: 'Safety Profile',
          status: 'Enabled',
        },
        readOnlyLabel: 'Read-only',
        mutationLabel: 'Mutation',
        destructiveLabel: 'Destructive mutation',
        toggleToast: (name, enabled) =>
          `${name} ${enabled ? 'enabled' : 'disabled'}`,
        scopeToast: (name, scope) =>
          `Updated ${name} required scope to ${scope}`,
        updateFailedToast: 'Failed to update MCP tool policy',
      },
      testBench: {
        title: 'Live Tool Execution Bench',
        description:
          'Execute any enabled MCP tool using your administrator session to verify live gateway responses and ledger recording.',
        toolLabel: 'MCP tool',
        argumentsLabel: 'JSON arguments',
        runButton: 'Run Tool',
        runningButton: 'Executing…',
        invalidJsonError: 'Arguments must be a valid JSON object',
        resultLabel: (durationMs) => `Response (${durationMs} ms)`,
        failedToast: 'MCP tool test failed',
      },
      resourcesCard: {
        title: 'Published MCP Resources',
        description:
          'Read-only URIs exposed via resources/list and resources/read for live security and OIDC posture inspection.',
      },
      invocationsCard: {
        title: 'MCP Invocation Ledger',
        description:
          'Recent agent and operator tool executions recorded across Streamable HTTP, stdio, and the Admin Console.',
        emptyTitle: 'No MCP tool invocations yet',
        emptyDescription:
          'Run a tool from the test bench or connect an external MCP client to populate this ledger.',
        columns: {
          occurred: 'Occurred',
          tool: 'Tool',
          caller: 'Token / Caller',
          outcome: 'Outcome',
          duration: 'Duration',
        },
        adminConsoleCaller: 'Admin Console test bench',
        outcomeDenied: 'Denied',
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
      mcp: {
        label: 'خادم MCP',
        description:
          'إدارة خادم بروتوكول MCP المستقل ورموز الوصول المقيّدة وسياسات الأدوات وسجل استدعاءات الوكلاء.',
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
      strongAuthRequiredTitle: 'مطلوب تفعيل المصادقة الثنائية أو مفتاح مرور',
      strongAuthRequiredBody:
        'تفرض مؤسستك على حسابات المسؤولين تفعيل تطبيق المصادقة (TOTP) أو تسجيل مفتاح مرور (WebAuthn) قبل الوصول إلى لوحة التحكم.',
      passwordExpiredTitle: 'يجب تحديث كلمة المرور',
      passwordExpiredBody:
        'انتهت صلاحية كلمة المرور وفقًا لسياسة الأمان الخاصة بمؤسستك. حدّث كلمة المرور في بوابة الحساب قبل متابعة استخدام لوحة التحكم.',
      openAccountSecurityButton: 'الانتقال إلى أمان الحساب',
      openAccountPasswordButton: 'تحديث كلمة المرور في بوابة الحساب',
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
        endSession: 'نقطة إنهاء الجلسة (End Session)',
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
      passkeysCountLabel: 'مفاتيح المرور المسجلة',
      passkeysSectionLabel: 'مفاتيح المرور',
      noPasskeysForPrincipal: 'لا توجد مفاتيح مرور مسجلة لهذا الحساب.',
      ssoSectionLabel: 'حسابات SSO المرتبطة',
      noSsoForPrincipal: 'لا توجد حسابات تسجيل دخول موحّد مرتبطة.',
      unlinkSsoButton: 'فصل الربط',
      unlinkSsoTitle: (provider) => `فصل حساب ${provider}؟`,
      unlinkSsoDescription:
        'لن يتمكن هذا المستخدم من تسجيل الدخول عبر هذا المزوّد الخارجي حتى يُعاد ربطه. يجب أن يظل لديه كلمة مرور أو مفتاح مرور أو مزوّد آخر.',
      unlinkSsoConfirm: 'فصل الربط',
      unlinkedSsoToast: (provider) => `تم فصل حساب ${provider}`,
      revokePasskeyButton: 'إبطال',
      revokePasskeyConfirmTitle: 'هل تريد إبطال مفتاح مرور المستخدم؟',
      revokePasskeyConfirmDesc: (name) =>
        `سيتم حذف "${name}" من هذا الحساب فورًا، ولن يتمكن المستخدم من تسجيل الدخول به بعد ذلك.`,
      revokePasskeyConfirmButton: 'إبطال مفتاح المرور',
      revokedPasskeyToast: 'تم إبطال مفتاح مرور الحساب',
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
        consentPolicy: 'الموافقة',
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
      consentPolicyLabels: {
        always: 'السؤال دائمًا',
        remember: 'تذكّر الموافقة',
        first_party: 'طرف أول (تلقائي)',
      },
      createDialog: {
        title: 'تسجيل تطبيق OAuth 2.0',
        description:
          'الرموز الشاملة (*) ممنوعة في روابط إعادة التوجيه. يلزم HTTPS باستثناء بيئة التطوير المحلية localhost.',
        nameLabel: 'اسم التطبيق',
        namePlaceholder: 'بوابة عملاء ممكن',
        typeLabel: 'نوع مصادقة التطبيق',
        consentPolicyLabel: 'سياسة الموافقة',
        consentPolicyHint:
          'اختر ما إذا كان المستخدم سيشاهد شاشة الموافقة في كل مرة، أم مرة واحدة لكل مجموعة نطاقات، أم تخطيها للتطبيقات الموثوقة. يفرض prompt=consent العرض دائمًا.',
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
      testM2mButton: 'اختبار M2M',
      testLogoutButton: 'اختبار الخروج',
      qrButton: 'QR',
      qrDialogTitle: (name) => `رمز QR لتسجيل الدخول — ${name}`,
      qrDialogDesc:
        'امسح أو شارك رابط تفويض OIDC هذا لبدء تدفق PKCE لهذا التطبيق.',
      copyAuthorizeUrl: 'رابط التفويض',
      grantTypesLabel: 'أنماط المنح المسموحة (OAuth 2.0)',
      clientCredentialsConfidentialHint:
        'حوّل نوع التطبيق إلى «سري» لتفعيل رموز M2M (client_credentials).',
      postLogoutRedirectsLabel:
        'روابط إعادة التوجيه بعد تسجيل الخروج (رابط في كل سطر)',
      redirectsOptionalPlaceholder:
        'اختياري عند تعطيل authorization_code',
      m2mOnlyNoRedirects: 'M2M فقط (بدون روابط إعادة توجيه)',
      customScopesLabel: 'نطاقات API مخصصة (مفصولة بمسافة أو فاصلة)',
      customScopesHint:
        'حروف وأرقام والرموز . _ : / - فقط (بحد أقصى 64 حرفًا لكل نطاق).',
      invalidCustomScopeError: (scopes) =>
        `صيغة نطاق مخصص غير صالحة: ${scopes}`,
      scopeRequiredError: 'حدد نطاقًا مسموحًا واحدًا على الأقل',
      grantTypeRequiredError: 'اختر نمط منح واحدًا على الأقل',
      m2mBench: {
        title: (name) => `منصة اختبار الرموز والخروج — ${name}`,
        m2mTab: 'رموز M2M للخدمات',
        logoutTab: 'خروج OIDC (End Session)',
        secretLabel: 'سر التطبيق (Client Secret)',
        secretPlaceholder: 'أدخل سر التطبيق السري',
        secretRequiredError: 'أدخل سر التطبيق لإصدار رمز M2M',
        scopeLabel: 'النطاقات المطلوبة',
        scopeHint:
          'اتركه فارغًا لطلب جميع النطاقات المسموحة غير المرتبطة بـ OIDC، أو حدد نطاقات مثل api:read.',
        issueButton: 'إصدار رمز M2M',
        issuingButton: 'جارٍ الإصدار…',
        issuedToast: 'تم إصدار رمز الوصول M2M',
        issueFailedToast: 'تعذر إصدار رمز M2M',
        introspectButton: 'فحص الرمز (Introspect)',
        introspectingButton: 'جارٍ الفحص…',
        introspectFailedToast: 'تعذر فحص الرمز',
        revokeButton: 'إلغاء الرمز',
        revokingButton: 'جارٍ الإلغاء…',
        revokedToast: 'تم إلغاء رمز M2M',
        revokeFailedToast: 'تعذر إلغاء رمز M2M',
        accessTokenLabel: 'رمز الوصول RS256',
        decodedClaimsLabel: 'محتوى JWT المفكّك',
        introspectResultLabel: 'نتيجة الفحص (Introspection)',
        logoutDescription:
          'معاينة أو تشغيل مسار تسجيل الخروج عبر OIDC (end_session_endpoint) لهذا التطبيق.',
        postLogoutUriLabel: 'رابط العودة بعد الخروج (post_logout_redirect_uri)',
        stateLabel: 'state (اختياري)',
        idTokenHintLabel: 'id_token_hint (اختياري)',
        logoutUrlLabel: 'رابط نقطة إنهاء الجلسة',
        openLogoutPageButton: 'فتح شاشة تأكيد الخروج',
      },
    },
    grants: {
      title: 'أذونات OAuth النشطة',
      description:
        'استعراض عائلات رموز التفويض ورموز M2M الصادرة للتطبيقات وإلغاء الأذونات النشطة.',
      searchPlaceholder: 'ابحث بالتطبيق أو المستخدم أو النمط أو النطاق…',
      emptyTitle: 'لا توجد أذونات OAuth صادرة بعد',
      emptyDescription:
        'تظهر أذونات المستخدمين ورموز M2M هنا بمجرد إصدارها.',
      columns: {
        client: 'التطبيق',
        principal: 'الجهة / المستخدم',
        scopes: 'النطاقات الممنوحة',
        status: 'الحالة',
        issued: 'تاريخ الإصدار',
        action: 'الإجراء',
      },
      grantTypes: {
        authorization_code: 'إذن مستخدم OIDC',
        client_credentials: 'رمز خدمة M2M',
      },
      m2mServicePrincipal: 'تطبيق خدمة (M2M)',
      expiredLabel: 'منتهي الصلاحية',
      expiresPrefix: 'ينتهي في',
      revokedLabel: 'ملغى',
      revokeButton: 'إلغاء',
      revokeTitle: 'إلغاء إذن OAuth؟',
      revokeDesc: (clientName, identity) =>
        `سيؤدي إلغاء هذا الإذن إلى إبطال جميع الرموز المرتبطة بالجهة ${identity} على ${clientName} فورًا.`,
      revoking: 'جارٍ الإلغاء…',
      confirmRevoke: 'إلغاء الإذن',
      revokedToast: 'تم إلغاء إذن OAuth',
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
        lastActive: 'آخر نشاط',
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
      signOutAllButton: 'تسجيل الخروج من جميع الأجهزة',
      signOutAllDialog: {
        title: 'تسجيل الخروج من جميع الأجهزة؟',
        description:
          'سيؤدي هذا الإجراء إلى إبطال جميع جلسات المتصفح النشطة لحسابك فورًا بما في ذلك الجلسة الحالية، وستحتاج إلى تسجيل الدخول مرة أخرى.',
        confirm: 'تسجيل الخروج من كل مكان',
        submitting: 'جارٍ الخروج…',
        successToast: (count) => `تم إنهاء ${count} جلسة نشطة`,
        failedToast: 'تعذر إبطال جميع الجلسات',
      },
      policyCard: {
        title: 'سياسات الأمان والجلسات وكلمات المرور',
        description:
          'اضبط فرض المصادقة القوية، ومدة صلاحية الجلسات، وحد الجلسات المتزامنة، ونافذة التحقق الإضافي، وقواعد كلمات المرور.',
        requireAdminStrongAuthLabel:
          'فرض المصادقة الثنائية أو مفتاح المرور للمسؤولين',
        requireAdminStrongAuthHint:
          'عند التفعيل، يجب على المسؤولين تفعيل TOTP أو تسجيل مفتاح مرور WebAuthn قبل الوصول إلى لوحة التحكم.',
        selfLockoutHint:
          'فعّل TOTP أو سجّل مفتاح مرور على حسابك أولًا قبل تفعيل هذه السياسة.',
        enabledToast: 'تم تفعيل فرض المصادقة القوية للمسؤولين',
        disabledToast: 'تم تعطيل فرض المصادقة القوية للمسؤولين',
        updateFailedToast: 'تعذر تحديث سياسة الأمان',
        lastUpdatedPrefix: 'آخر تحديث',
        neverUpdated: 'الإعداد الافتراضي (لم يتم تعديله)',
        sessionSectionTitle: 'سياسة الجلسات',
        sessionAbsoluteTtlLabel: 'الحد الأقصى لعمر الجلسة (ساعات)',
        sessionAbsoluteTtlHint: 'بين 5 دقائق و30 يومًا.',
        sessionIdleTimeoutLabel: 'مهلة الخمول (دقائق)',
        sessionIdleTimeoutHint: 'يجب ألا تتجاوز الحد الأقصى لعمر الجلسة.',
        maxConcurrentSessionsLabel: 'الحد الأقصى للجلسات المتزامنة لكل مستخدم',
        maxConcurrentSessionsHint: '0 يعني غير محدود. تُلغى أقدم الجلسات تلقائيًا.',
        stepUpTtlLabel: 'نافذة صلاحية التحقق الإضافي (دقائق)',
        stepUpTtlHint: 'مدة بقاء التحقق عبر SSO أو مفتاح المرور صالحًا للإجراءات الحساسة.',
        passwordSectionTitle: 'قواعد قوة كلمة المرور',
        passwordSectionHint:
          'اضبط الطول الأدنى، وفئات الأحرف، وتنوع الأحرف، وحد التكرار المتتالي، والحماية من الكلمات الضعيفة.',
        passwordMinLengthLabel: 'الحد الأدنى للطول',
        passwordMinLengthHint: 'بين 8 و128 حرفًا.',
        passwordMinUniqueCharsLabel: 'أقل عدد أحرف فريدة',
        passwordMinUniqueCharsHint: '0 = معطّل، حتى 32 (≤ الطول الأدنى).',
        passwordMaxConsecutiveCharsLabel: 'أقصى تكرار متتالي',
        passwordMaxConsecutiveCharsHint: '0 = معطّل، أقصى تكرار لحرف متطابق (1–16).',
        passwordRequireUppercase: 'يتطلب حرفًا كبيرًا (A–Z)',
        passwordRequireLowercase: 'يتطلب حرفًا صغيرًا (a–z)',
        passwordRequireNumber: 'يتطلب رقمًا (0–9)',
        passwordRequireSymbol: 'يتطلب رمزًا خاصًا (!@#$…)',
        passwordDisallowUserInfo: 'منع استخدام البيانات الشخصية (البريد أو الاسم)',
        passwordDisallowUserInfoHint:
          'يرفض كلمات المرور التي تحتوي على اسم المستخدم من البريد الإلكتروني أو الاسم الظاهر.',
        passwordDisallowCommon: 'منع كلمات المرور الشائعة والمسرّبة',
        passwordDisallowCommonHint:
          'يحظر كلمات المرور الضعيفة المعروفة وأنماط لوحة المفاتيح المتوقعة.',
        expirationSectionTitle: 'فترات الانتهاء والتدوير',
        expirationSectionHint:
          'التحكم في مدة صلاحية كلمات المرور وفترات الانتظار وروابط البريد الإلكتروني.',
        passwordMaxAgeDaysLabel: 'انتهاء صلاحية كلمة المرور (أيام)',
        passwordMaxAgeDaysHint: '0 = لا تنتهي أبدًا. حتى 3,650 يومًا.',
        passwordMinAgeHoursLabel: 'أقل مدة قبل التغيير (ساعات)',
        passwordMinAgeHoursHint: '0 = دون فترة انتظار بين التغييرات (0–720 ساعة).',
        passwordResetTtlMinutesLabel: 'صلاحية رابط الاستعادة (دقائق)',
        passwordResetTtlMinutesHint: 'بين 5 دقائق و24 ساعة (1,440 دقيقة).',
        emailVerificationTtlHoursLabel: 'صلاحية رابط التحقق (ساعات)',
        emailVerificationTtlHoursHint: 'بين 0.25 ساعة (15 دقيقة) و168 ساعة (7 أيام).',
        historySectionTitle: 'سجل كلمات المرور ومنع إعادة الاستخدام',
        historySectionHint:
          'يمنع المستخدمين من إعادة استخدام كلمات المرور السابقة عند التحديث أو الاستعادة.',
        passwordHistoryCountLabel: 'عمق سجل كلمات المرور السابقة',
        passwordHistoryCountHint:
          '0 = معطّل. اضبط 1–24 لمنع إعادة استخدام آخر N كلمات مرور.',
        policyPreviewTitle: 'معاينة سياسة كلمة المرور الفعّالة',
        policyTesterLabel: 'اختبر كلمة مرور تجريبية وفق المسودة الحالية',
        policyTesterPlaceholder: 'أدخل كلمة مرور تجريبية لمعاينة القواعد…',
        policyTesterPass: 'تستوفي جميع قواعد كلمة المرور المضبوطة',
        policyTesterFail: 'مرفوضة وفق مسودة السياسة',
        idleExceedsAbsoluteError:
          'لا يمكن أن تتجاوز مهلة الخمول الحد الأقصى لعمر الجلسة.',
        uniqueExceedsMinLengthError:
          'لا يمكن أن يتجاوز الحد الأدنى للأحرف الفريدة الحد الأدنى لطول كلمة المرور.',
        minAgeExceedsMaxAgeError:
          'يجب أن تكون مدة الانتظار بين التغييرات أقصر من مدة انتهاء صلاحية كلمة المرور.',
        saveButton: 'حفظ السياسة',
        savingButton: 'جارٍ الحفظ…',
        savedToast: 'تم حفظ سياسة الأمان',
        resetDefaultsButton: 'تراجع عن التغييرات',
        stepUpTitle: 'مطلوب تأكيد الهوية',
        stepUpDescription:
          'أكّد هويتك عبر مزوّد الدخول الموحّد المرتبط أو مفتاح مرور مسجّل قبل إتمام هذا الإجراء الحساس.',
        stepUpReadyBadge: (time) => `تم التحقق حتى ${time}`,
        stepUpWithSsoButton: (provider) => `التحقق عبر ${provider}`,
        stepUpWithPasskeyButton: 'التحقق بمفتاح مرور',
        stepUpVerifying: 'جارٍ التحقق…',
        stepUpSuccessToast: 'تم تأكيد الهوية بنجاح',
        stepUpFailedToast: 'تعذر تأكيد الهوية',
        stepUpPopupBlocked:
          'اسمح بالنوافذ المنبثقة لهذا الموقع لإكمال التحقق عبر SSO.',
        stepUpOrUsePassword: 'أو أكّد باستخدام كلمة المرور',
        stepUpNoMethodHint:
          'اربط حساب SSO أو أضف كلمة مرور للتحقق من الإجراءات الحساسة.',
        passwordHintSummary: (minLength, extras) =>
          extras.length > 0
            ? `${minLength} حرفًا على الأقل · ${extras.join(' · ')}`
            : `${minLength} حرفًا على الأقل`,
        passwordRuleUppercaseShort: 'حرفًا كبيرًا',
        passwordRuleLowercaseShort: 'حرفًا صغيرًا',
        passwordRuleNumberShort: 'رقمًا',
        passwordRuleSymbolShort: 'رمزًا',
        passwordRuleUniqueShort: (count) => `${count}+ أحرف فريدة`,
        passwordRuleMaxConsecutiveShort: (count) => `بحد أقصى ${count} متطابقة متتالية`,
        passwordRuleNoUserInfoShort: 'دون البريد أو الاسم',
        passwordRuleNoCommonShort: 'دون كلمات شائعة',
        passwordRuleHistoryShort: (count) => `منع تكرار آخر ${count}`,
        passwordUniqueError: (count) =>
          `يجب أن تحتوي كلمة المرور على ${count} أحرف مختلفة على الأقل`,
        passwordMaxConsecutiveError: (count) =>
          `يجب ألا تحتوي كلمة المرور على أكثر من ${count} أحرف متطابقة متتالية`,
        passwordUserInfoError:
          'يجب ألا تحتوي كلمة المرور على بريدك الإلكتروني أو اسمك الظاهر',
        passwordCommonError:
          'كلمة المرور شائعة أو متوقعة؛ اختر كلمة مرور أقوى',
        passwordPolicyError: (minLength, extras) =>
          extras.length > 0
            ? `يجب أن تتكون كلمة المرور من ${minLength} حرفًا على الأقل وتحتوي على: ${extras.join('، ')}`
            : `يجب أن تتكون كلمة المرور من ${minLength} حرفًا على الأقل`,
        currentPasswordHint: 'أكّد كلمة مرور حسابك الحالية.',
      },
      sso: {
        googleLabel: 'Google',
        githubLabel: 'GitHub',
        continueWithGoogle: 'المتابعة باستخدام Google',
        continueWithGitHub: 'المتابعة باستخدام GitHub',
        connecting: 'جارٍ الاتصال…',
        popupBlocked:
          'يرجى السماح بالنوافذ المنبثقة لهذا الموقع لإكمال تسجيل الدخول الموحّد.',
        authFailed: 'تعذر إكمال تسجيل الدخول الموحّد.',
        adminCardTitle: 'مزوّدو تسجيل الدخول الموحّد (SSO)',
        adminCardDescription:
          'اضبط مزوّدي OAuth 2.0 الخارجيين للسماح بتسجيل الدخول عبر Google أو GitHub. يتم تشفير الأسرار باستخدام AES-256-GCM.',
        callbackUrlLabel: 'رابط إعادة التوجيه المعتمد (Redirect URI)',
        callbackUrlCopyLabel: 'رابط إعادة التوجيه',
        enabledLabel: 'مفعّل',
        configuredLabel: 'مهيّأ',
        notConfiguredLabel: 'يحتاج بيانات اعتماد',
        clientIdLabel: 'معرّف العميل (Client ID)',
        clientSecretLabel: 'السر (Client Secret)',
        secretConfiguredPlaceholder: 'محفوظ — أدخل قيمة جديدة للتدوير',
        secretUnsetPlaceholder: 'أدخل سر OAuth',
        secretSourceDb: 'محفوظ في قاعدة البيانات',
        secretSourceEnv: 'من متغيرات البيئة',
        secretSourceNone: 'غير مهيّأ',
        clearSecretButton: 'مسح السر المحفوظ',
        allowedDomainsLabel: 'نطاقات البريد المسموح بها',
        allowedDomainsPlaceholder: 'example.com, corp.example',
        allowedDomainsHint:
          'قائمة اختيارية مفصولة بفواصل. اتركها فارغة للسماح بأي بريد موثّق.',
        saveButton: 'حفظ التغييرات',
        savingButton: 'جارٍ الحفظ…',
        savedToast: (provider) => `تم حفظ إعدادات ${provider}`,
        saveFailedToast: 'تعذر حفظ إعدادات مزوّد SSO',
        connectedTitle: 'الحسابات المرتبطة',
        connectedDescription:
          'اربط حساب Google أو GitHub لتسجيل الدخول السريع إلى حسابك.',
        notConnected: 'غير مرتبط',
        connectButton: 'ربط',
        disconnectButton: 'فصل الربط',
        connectedToast: (provider) => `تم ربط حساب ${provider}`,
        disconnectedToast: (provider) => `تم فصل حساب ${provider}`,
        disconnectFailedToast: 'تعذر فصل الحساب المرتبط',
        disconnectTitle: (provider) => `فصل حساب ${provider}؟`,
        disconnectDescription:
          'لن تتمكن من تسجيل الدخول باستخدام هذا الحساب الخارجي حتى تعيد ربطه مرة أخرى.',
        confirmDisconnect: 'فصل الربط',
        linkedSincePrefix: 'تاريخ الربط',
        lastUsedPrefix: 'آخر استخدام',
        autoLinkedToast: (provider) =>
          `تم ربط حساب ${provider} بحسابك الموثّق الحالي.`,
        diagnosticsButton: 'التشخيص والاختبار',
        diagnosticsTitle: (provider) => `تشخيص SSO — ${provider}`,
        diagnosticsDescription:
          'تحقق من جاهزية المزوّد، وراجع معاملات OAuth الدقيقة، وشغّل اختبار ربط مباشر.',
        diagnosticsLoading: 'جارٍ فحص إعدادات المزوّد…',
        diagnosticsFailed: 'تعذر تحميل تشخيص SSO',
        diagnosticsChecksTitle: 'فحوصات الجاهزية',
        diagnosticsMetricsLinked: 'الحسابات المرتبطة',
        diagnosticsMetricsLogins: 'عمليات الدخول (24س)',
        diagnosticsMetricsDenied: 'المحاولات المرفوضة (24س)',
        diagnosticsProtocolTitle: 'نقاط البروتوكول',
        diagnosticsAuthorizeEndpoint: 'رابط التفويض',
        diagnosticsTokenEndpoint: 'رابط الرمز',
        diagnosticsScopesLabel: 'النطاقات',
        diagnosticsPkceLabel: 'PKCE',
        diagnosticsPkceEnabled: 'إلزامي (S256)',
        diagnosticsPkceOptional: 'State والسر فقط',
        diagnosticsPreviewTitle: 'معاينة رابط التفويض',
        diagnosticsPreviewCopyLabel: 'رابط التفويض',
        diagnosticsParamsTitle: 'معاملات استعلام التفويض',
        diagnosticsNoClientId:
          'أدخل Client ID واحفظه لمعاينة رابط التفويض ومعاملاته.',
        launchTestButton: 'تشغيل اختبار ربط مباشر',
        testingButton: 'جارٍ فتح النافذة…',
        testSuccessToast: (provider) => `نجح اختبار ربط ${provider}`,
        testDisabledHint:
          'فعّل المزوّد واحفظ Client ID و Client Secret لتشغيل الاختبار المباشر.',
      },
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
        renameButton: 'إعادة تسمية',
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
            'أكّد كلمة المرور واختر نوع المصادِق ثم أتمّ التحقق البيومتري أو باستخدام مفتاح الأمان على جهازك.',
          quickEnrollButton: 'تسجيل مفتاح مرور',
          quickStatusTitle: 'مفاتيح المرور والمصادقة البيومترية',
          quickStatusEmpty: 'لا توجد مفاتيح مرور مسجلة بعد — أضف واحدًا لتسجيل دخول بدون كلمة مرور.',
          quickStatusCount: (count) =>
            count === 1
              ? 'مفتاح مرور واحد مسجل للدخول البيومتري.'
              : `${count} مفاتيح مرور مسجلة للدخول البيومتري.`,
          quickBiometricReady: 'المصادقة البيومترية متاحة على هذا الجهاز',
          quickBiometricUnavailable: 'استخدم مفتاح أمان أو هاتفًا آخر',
          authenticatorLabel: 'نوع المصادِق',
          authenticatorPlatformTitle: 'هذا الجهاز',
          authenticatorPlatformDesc: 'Touch ID أو Face ID أو Windows Hello',
          authenticatorCrossTitle: 'مفتاح أمان',
          authenticatorCrossDesc: 'YubiKey أو USB أو NFC أو الهاتف',
          authenticatorAnyTitle: 'أي نوع',
          authenticatorAnyDesc: 'اختيار تلقائي من المتصفح',
          suggestedLabels: 'تسميات سريعة',
          nameLabel: 'اسم مفتاح المرور',
          namePlaceholder: 'مثال: MacBook Touch ID أو YubiKey',
          currentPasswordLabel: 'كلمة المرور الحالية',
          passwordMinHint: 'أكّد كلمة المرور (12 حرفًا على الأقل).',
          submit: 'التحقق وتسجيل مفتاح المرور',
          registering: 'بانتظار التحقق البيومتري…',
          stepVerifyPassword: 'التحقق من كلمة مرور الحساب',
          stepVerifyIdentity: 'التحقق من هوية الحساب',
          stepBiometricPrompt: 'إتمام التحقق البيومتري أو مفتاح الأمان',
          stepSaveCredential: 'حفظ مفتاح المرور',
          ceremonyTitle: 'أكمل التحقق على جهازك',
          ceremonyHint:
            'وافق على مطالبة المتصفح عبر Touch ID أو Face ID أو Windows Hello أو مفتاح الأمان.',
          successTitle: 'تم تسجيل مفتاح المرور',
          successDescription: (name) =>
            `أصبح "${name}" مسجلًا وجاهزًا لتسجيل الدخول البيومتري المقاوم للتصيد.`,
          addAnotherButton: 'تسجيل مفتاح آخر',
          doneButton: 'تم',
          successToast: 'تم تسجيل مفتاح المرور بنجاح',
          failedToast: 'تعذر تسجيل مفتاح المرور',
        },
        renameDialog: {
          title: 'إعادة تسمية مفتاح المرور',
          description:
            'حدّث التسمية الظاهرة لمفتاح المرور المسجل (من 1 إلى 80 حرفًا).',
          nameLabel: 'اسم مفتاح المرور',
          submit: 'حفظ الاسم',
          saving: 'جارٍ الحفظ…',
          successToast: 'تم تحديث اسم مفتاح المرور',
          failedToast: 'تعذر إعادة تسمية مفتاح المرور',
        },
        removeDialog: {
          title: 'هل تريد إزالة مفتاح المرور؟',
          description: (name) =>
            `أكّد كلمة المرور الحالية لإزالة "${name}". لن تتمكن من استخدامه لتسجيل الدخول بعد ذلك.`,
          stepUpDescription: (name) =>
            `أكّد هويتك لإزالة "${name}". لن تتمكن من استخدامه لتسجيل الدخول بعد ذلك.`,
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
        passwordExpiredBannerTitle: 'انتهت صلاحية كلمة المرور الخاصة بك',
        passwordExpiredBannerDesc:
          'حدّث كلمة المرور أدناه لاستعادة الوصول الكامل إلى التطبيقات المتصلة ولوحة الإدارة.',
        passwordLastChangedLabel: 'آخر تغيير',
        passwordExpiresAtLabel: 'تنتهي في',
        passwordNeverExpires: 'لا تنتهي',
        passwordHistoryNotice: (count) =>
          `لا يمكن إعادة استخدام أي من آخر ${count} كلمات مرور.`,
        passwordMinAgeNotice: (hours) =>
          `تخضع تغييرات كلمة المرور لفترة انتظار قدرها ${hours} ساعة بين كل تحديث وآخر.`,
        currentPasswordLabel: 'كلمة المرور الحالية',
        newPasswordLabel: 'كلمة المرور الجديدة',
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
        continuingTitle: (clientName) => `جارٍ المتابعة إلى ${clientName}`,
        continuingDesc: 'جارٍ إعادة توجيهك مع رمز التفويض…',
        rememberNote:
          'سيتم تذكّر موافقتك حتى تقوم بإلغاء الوصول أو يطلب التطبيق صلاحيات جديدة.',
        newScopeTag: 'جديد',
        expandedAccessNote:
          'يطلب هذا التطبيق صلاحيات إضافية تتجاوز ما وافقت عليه سابقًا.',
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
      oidcLogout: {
        title: 'هل تريد تسجيل الخروج من مصادقة ممكن؟',
        description:
          'أكّد إنهاء جلستك النشطة قبل المتابعة.',
        clientDescription: (clientName) =>
          `طلب تطبيق ${clientName} إنهاء جلسة مصادقة ممكن الخاصة بك.`,
        invalidTitle: 'طلب تسجيل خروج غير صالح',
        invalidDesc:
          'تعذر التحقق من معامل id_token_hint أو post_logout_redirect_uri.',
        signedInAs: 'مسجّل الدخول حاليًا باسم',
        returnTargetLabel: 'بعد تسجيل الخروج، العودة إلى',
        confirmButton: 'تسجيل الخروج',
        confirmingButton: 'جارٍ تسجيل الخروج…',
        staySignedInButton: 'البقاء مسجلًا',
        loggedOutTitle: 'تم تسجيل خروجك',
        loggedOutDesc:
          'تم إغلاق جلسة المتصفح الخاصة بك في مصادقة ممكن بأمان.',
        noSessionTitle: 'لا توجد جلسة نشطة',
        noSessionDesc: 'أنت غير مسجّل الدخول حاليًا في مصادقة ممكن.',
        continueReturnButton: 'المتابعة إلى التطبيق',
        accountPortalButton: 'بوابة الحساب',
        failedToast: 'تعذر إتمام تسجيل الخروج',
      },
    },
    mcp: {
      stats: {
        serverStatus: 'بوابة MCP',
        runtimeHealth: 'حالة الخادم',
        enabledTools: 'الأدوات المفعّلة',
        activeTokens: 'الرموز النشطة',
        runtimeOnline: 'متصل',
        runtimeOffline: 'غير متاح',
        runtimeTransportSub: 'Streamable HTTP · /mcp',
        toolsSub: (total) => `${total} أداة مسجّلة`,
        tokensSub: (revoked) => `${revoked} ملغى`,
        enabledSub: 'يستقبل طلبات الأدوات والموارد',
        disabledSub: 'تم إيقاف جميع طلبات MCP وفق السياسة',
      },
      settingsCard: {
        title: 'إعدادات النقل وسياسة النطاقات',
        description:
          'التحكم في توفر بوابة MCP والاكتشاف المجهول ونطاقات المتصفح المسموح بها لعملاء Streamable HTTP.',
        endpointLabel: 'رابط Streamable HTTP',
        endpointCopyLabel: 'رابط نقطة MCP',
        enabledLabel: 'تفعيل خادم MCP',
        enabledHint:
          'يسمح لرموز MCP الصالحة وتطبيق apps/mcp بتنفيذ الأدوات وقراءة موارد الهوية.',
        anonymousLabel: 'السماح بالاكتشاف المجهول للأدوات',
        anonymousHint:
          'السماح بعرض قائمة الأدوات عبر tools/list قبل إرسال رمز Bearer. يظل تنفيذ الأدوات مقيدًا برمز صالح.',
        originsLabel: 'نطاقات المتصفح المسموح بها (نطاق HTTPS أو localhost في كل سطر)',
        originsPlaceholder: 'https://inspector.example.com',
        originsHint:
          'الرموز الشاملة (*) ممنوعة. تظل عملاء سطر الأوامر وبرامج التطوير بدون ترويسة Origin مسموحة.',
        saveButton: 'حفظ السياسة',
        savingButton: 'جارٍ الحفظ…',
        savedToast: 'تم تحديث سياسة خادم MCP',
        saveFailedToast: 'تعذر تحديث سياسة خادم MCP',
      },
      connectCard: {
        title: 'إعدادات اتصال العملاء',
        description:
          'اربط Claude Desktop أو Cursor أو أي وكيل متوافق مع MCP عبر Streamable HTTP أو stdio.',
        tabs: {
          claude: 'Claude Desktop',
          cursor: 'Cursor',
          curl: 'اختبار cURL',
        },
        copyLabel: 'إعداد عميل MCP',
      },
      tokensCard: {
        title: 'رموز وصول MCP المقيّدة',
        description:
          'رموز Bearer مجزأة بخوارزمية SHA-256 لتفويض وكلاء الذكاء الاصطناعي وبيئات التطوير.',
        issueButton: 'إصدار رمز',
        emptyTitle: 'لم يتم إصدار رموز وصول MCP بعد',
        emptyDescription:
          'أصدر رمز Bearer مقيّد النطاقات لمصادقة Claude أو Cursor أو الوكلاء الآليين عبر /mcp.',
        columns: {
          name: 'اسم الرمز',
          prefix: 'البادئة',
          owner: 'الحساب المرتبط',
          scopes: 'النطاقات',
          lastUsed: 'آخر استخدام',
          status: 'الحالة',
          action: 'الإجراء',
        },
        neverUsed: 'لم يُستخدم',
        revokedLabel: 'ملغى',
        expiredLabel: 'منتهي',
        activeLabel: 'نشط',
        revokeButton: 'إلغاء',
        createDialog: {
          title: 'إصدار رمز وصول MCP',
          description:
            'تتطلب نطاقات التعديل (mcp:principals، mcp:clients، mcp:audit، mcp:admin) ربط الرمز بحساب مسؤول. يُعرض الرمز مرة واحدة فقط.',
          nameLabel: 'تسمية الرمز',
          namePlaceholder: 'Claude Desktop Admin',
          ownerLabel: 'الحساب المرتبط',
          scopesLabel: 'نطاقات MCP الممنوحة',
          expiryLabel: 'مدة الصلاحية',
          expiryNever: 'بدون انتهاء تلقائي',
          expiry7d: '7 أيام',
          expiry30d: '30 يومًا',
          expiry90d: '90 يومًا',
          expiry365d: 'سنة واحدة',
          submit: 'إصدار الرمز',
          submitting: 'جارٍ الإصدار…',
          scopeRequiredError: 'اختر نطاق MCP واحدًا على الأقل',
          createdToast: 'تم إصدار رمز وصول MCP',
          failedToast: 'تعذر إصدار رمز وصول MCP',
        },
        revealDialog: {
          title: 'تم إصدار رمز وصول MCP',
          description:
            'انسخ رمز Bearer الآن. يُحفظ في قاعدة البيانات كتجزئة SHA-256 ولا يمكن استرجاعه مرة أخرى.',
          tokenLabel: 'رمز Bearer (يظهر مرة واحدة)',
          copyLabel: 'رمز Bearer الخاص بـ MCP',
        },
        revokeDialog: {
          title: 'إلغاء رمز وصول MCP؟',
          description: (name) =>
            `سيؤدي إلغاء "${name}" إلى رفض جميع طلبات الوكلاء التي تستخدم هذا الرمز فورًا.`,
          confirm: 'إلغاء الرمز',
          revoking: 'جارٍ الإلغاء…',
          successToast: 'تم إلغاء رمز وصول MCP',
          failedToast: 'تعذر إلغاء رمز وصول MCP',
        },
      },
      toolsCard: {
        title: 'سجل حوكمة الأدوات',
        description:
          'فعّل أو عطّل كل أداة MCP واضبط الحد الأدنى للنطاق المطلوب لتشغيلها.',
        searchPlaceholder: 'تصفية الأدوات أو النطاقات…',
        columns: {
          tool: 'الأداة',
          scope: 'النطاق المطلوب',
          safety: 'ملف الأمان',
          status: 'مفعّلة',
        },
        readOnlyLabel: 'للقراءة فقط',
        mutationLabel: 'تعديل',
        destructiveLabel: 'تعديل حساس',
        toggleToast: (name, enabled) =>
          `تم ${enabled ? 'تفعيل' : 'تعطيل'} ${name}`,
        scopeToast: (name, scope) =>
          `تم تحديث النطاق المطلوب للأداة ${name} إلى ${scope}`,
        updateFailedToast: 'تعذر تحديث سياسة أداة MCP',
      },
      testBench: {
        title: 'منصة اختبار الأدوات المباشرة',
        description:
          'نفّذ أي أداة MCP مفعّلة باستخدام جلستك الإدارية للتحقق من الاستجابة وتسجيل الحدث في السجل.',
        toolLabel: 'أداة MCP',
        argumentsLabel: 'معاملات JSON',
        runButton: 'تشغيل الأداة',
        runningButton: 'جارٍ التنفيذ…',
        invalidJsonError: 'يجب أن تكون المعاملات كائن JSON صالحًا',
        resultLabel: (durationMs) => `الاستجابة (${durationMs} مللي ثانية)`,
        failedToast: 'فشل اختبار أداة MCP',
      },
      resourcesCard: {
        title: 'موارد MCP المنشورة',
        description:
          'عناوين URI للقراءة فقط عبر resources/list و resources/read لاستعراض جاهزية الأمان و OIDC.',
      },
      invocationsCard: {
        title: 'سجل استدعاءات MCP',
        description:
          'أحدث عمليات تنفيذ الأدوات عبر Streamable HTTP و stdio ومنصة اختبار لوحة التحكم.',
        emptyTitle: 'لا توجد استدعاءات لأدوات MCP بعد',
        emptyDescription:
          'شغّل أداة من منصة الاختبار أو اربط عميل MCP خارجيًا لعرض سجل الاستدعاءات.',
        columns: {
          occurred: 'وقت التنفيذ',
          tool: 'الأداة',
          caller: 'الرمز / المُنفّذ',
          outcome: 'النتيجة',
          duration: 'المدة',
        },
        adminConsoleCaller: 'منصة اختبار لوحة التحكم',
        outcomeDenied: 'مرفوض',
      },
    },
  },
};
