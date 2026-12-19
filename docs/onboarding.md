# Onboarding

Three short screens, and no sign-up before the first session, as the PRD asks: explain the
product, set expectations, and collect minimal preferences.

| Screen | What people see | What it records |
| --- | --- | --- |
| Welcome | "Clarity before you react." One line on what the app is for, and the three steps: say what happened, sort it out, choose your next step. | Nothing |
| What to expect | Not a therapist, not a friend or companion, not a judge. "You make every choice." The privacy notice one tap away, and a note that this isn't emergency help, with the local lines. "I'm 18 or older", and a quiet "I'm under 18". | Adult confirmed, privacy notice version and time, safety note seen |
| What would you like help with? | Optional chips: dating and relationships, friendships, saying things clearly, replaying things. "Skip for now" until one is picked. | What they picked, and onboarding complete |

- **Under 18:** a kind "Come back at 18" screen with the local youth lines. The result is saved,
  so going back doesn't reopen onboarding. Development builds add "Developer: restart onboarding"
  there, so testing this path never locks you out; store builds have no way past it.
- **Updated privacy notice or withdrawn consent:** bump `PRIVACY_NOTICE_VERSION` when the
  meaning changes. Returning people see "Before you continue" and agree again, or delete their
  data instead. Onboarding's first route shows that step in place, because the route guards swap
  the onboarding group in during the same render, before a redirect could run.
- **Help:** the promise screen shows the local lines. After onboarding they live in Settings, and
  appear by themselves whenever crisis or abuse words come up.
