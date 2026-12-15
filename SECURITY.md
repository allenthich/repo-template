# Security policy

This policy explains how to report a vulnerability and what to keep out of Git.

## Report a vulnerability privately

Don't open a public issue or pull request for a vulnerability.

1. Open the **Security** tab of this repository on GitHub.
2. Select **Report a vulnerability**.
3. Describe the impact, the steps to reproduce it, and the affected version or
   commit.

Only you and the maintainers can read the report. Security fixes land on the
latest version only.

## Keep secrets out of Git

| Never commit                                 | Commit this instead                               |
| -------------------------------------------- | ------------------------------------------------- |
| API keys, tokens, passwords, or private keys | The variable name, in `.env.example`              |
| `.env` files                                 | `.env.example` with placeholder values            |
| Real cloud account IDs                       | `000000000000`, `111111111111`, or `222222222222` |
| Client names and customer data               | Made-up names and generated fixtures              |

If you commit a secret, revoke it first. Deleting the commit isn't enough,
because forks, clones, and caches keep it.
