/**
 * Clerk's colours for every widget, set on <ClerkProvider>. They point at our
 * theme variables, so the account menu and profile follow light and dark.
 */
export const clerkTheme = {
  variables: {
    borderRadius: "0.625rem",
    colorBackground: "var(--card)",
    colorForeground: "var(--card-foreground)",
    colorPrimary: "var(--primary)",
    colorPrimaryForeground: "var(--primary-foreground)",
    colorMuted: "var(--muted)",
    colorMutedForeground: "var(--muted-foreground)",
    colorInput: "var(--background)",
    colorInputForeground: "var(--foreground)",
    colorNeutral: "var(--foreground)",
    colorDanger: "var(--destructive)",
    colorRing: "var(--ring)",
  },
  elements: {
    // Clerk's own "Delete account" only removes the login and would leave the
    // boards behind. Settings has one that removes everything.
    profileSection__danger: { display: "none" },
  },
} as const;

/**
 * Maps Clerk's <SignIn /> / <SignUp /> widgets onto our shadcn theme tokens.
 * Because everything here references CSS variables that flip with `.dark`,
 * the widget follows the app theme automatically — no baseTheme needed.
 */
export const clerkAppearance = {
  variables: {
    borderRadius: "0.625rem",
    colorPrimary: "var(--ink-accent)",
  },
  elements: {
    rootBox: "w-full max-w-[26rem]",
    cardBox: "w-full shadow-none",
    card: "bg-card text-card-foreground border border-border rounded-2xl shadow-xl",
    headerTitle: "text-foreground",
    headerSubtitle: "text-muted-foreground",
    socialButtonsBlockButton:
      "border-border bg-background text-foreground hover:bg-accent hover:text-accent-foreground",
    socialButtonsBlockButtonText: "text-foreground font-medium",
    dividerLine: "bg-border",
    dividerText: "text-muted-foreground",
    formFieldLabel: "text-foreground",
    formFieldInput:
      "bg-background border-border text-foreground focus:ring-2 focus:ring-ring",
    formFieldInputShowPasswordButton:
      "text-muted-foreground hover:text-foreground",
    formButtonPrimary:
      "bg-(--ink-accent) text-white hover:bg-(--ink-accent)/85 dark:text-[#10131f] shadow-sm normal-case",
    formButtonReset: "text-muted-foreground hover:text-foreground",
    footer: "bg-transparent",
    footerActionText: "text-muted-foreground",
    footerActionLink:
      "text-(--ink-accent) hover:text-(--ink-accent)/80 font-medium",
    identityPreviewText: "text-foreground",
    identityPreviewEditButton: "text-primary hover:text-primary/80",
    otpCodeFieldInput: "bg-background border-border text-foreground",
    formResendCodeLink: "text-primary hover:text-primary/80",
    userButtonPopoverCard:
      "bg-popover text-popover-foreground border border-border",
    userButtonPopoverActionButton:
      "hover:bg-accent hover:text-accent-foreground",
  },
} as const;
