# Email templates

Paste these into Supabase: Authentication > Emails > Templates.

| Supabase template | File | Subject |
|---|---|---|
| Magic Link | `magic-link.html` | `Your login link for Growth, Income & Goals` |
| Confirm signup | `confirm-signup.html` | `Welcome to Growth, Income & Goals` |

Both use `{{ .ConfirmationURL }}` (the button) and `{{ .Token }}` (a code people can type in the app, needed for the home-screen app on iPhone, where email links open Safari instead).
The delete-account link also uses the Magic Link template, so that wording stays neutral ("open").
