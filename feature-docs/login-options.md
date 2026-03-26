## User Story: Multiple Login Options

**As a** developer who wants to try PairWaddle,  
**I want to** be able to sign in with GitHub, Google, or my email,  
**So that** I can choose the method I'm most comfortable with without worrying about privacy or account access.

---

### Acceptance Criteria

- [ ] User sees three login options on the landing page: GitHub, Google, and Email
- [ ] Clicking GitHub or Google redirects to the respective OAuth flow
- [ ] Clicking Email hides the login buttons and shows an email input field
- [ ] User can type their email and click "Send magic link" to receive a login link
- [ ] User can go back to the login options from the email view
- [ ] After successful login via any method, user is redirected to the dashboard
- [ ] A privacy note is visible on the landing page clarifying that no code or repository access is requested
- [ ] If a user signs up with one method and later tries another, the accounts are automatically linked if the email address matches
- [ ] User can see and manage linked login methods in their Account settings
- [ ] User can add or remove login methods from Account settings, as long as at least one remains active

---

### Edge Cases

- [ ] GitHub and Google accounts have different email addresses — treat as separate accounts, do not auto-link
- [ ] User tries to remove their only login method — show an error and block the action
- [ ] Magic link expires before the user clicks it — show a clear message and allow resending