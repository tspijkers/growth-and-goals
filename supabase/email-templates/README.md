# Email templates

Paste these into Supabase: Authentication > Emails > Templates.

| Supabase template | File | Subject |
|---|---|---|
| Magic Link | `magic-link.html` | `Your login link for Growth, Income & Goals` |
| Confirm signup | `confirm-signup.html` | `Welcome to Growth, Income & Goals` |

Both use `{{ .ConfirmationURL }}`, so the login process stays exactly the same.
The delete-account link also uses the Magic Link template, so that wording stays neutral ("open").
