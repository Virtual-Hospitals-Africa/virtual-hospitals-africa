# 💜 Virtual Hospitals Africa

🩺 Learn more about how we're connecting patients with care at [virtualhospitalsafrica.org](https://virtualhospitalsafrica.org)

💌 Wanting to contribute? See our open positions on [Idealist](https://www.idealist.org/en/nonprofit/318fda9457534eafa3fa691bba19f5ae-virtual-hospitals-africa-polokwane)

🛠️ Check out our [Engineering](https://virtualhospitalsafrica.notion.site/Engineering-bd877fee6c2f477e9f8b33550162304e?source=copy_link) documentation to learn how the system is architected and how to run it

[![Made with Fresh](https://fresh.deno.dev/fresh-badge-dark.svg)](https://fresh.deno.dev)

# Quickstart

You'll need deno, docker, and git-lfs

```shell
# Clone the repository and pull large files
git clone git@github.com:Virtual-Hospitals-Africa/virtual-hospitals-africa.git
git lfs pull

# In one terminal window
docker compose up

# In main terminal window
deno task docker db:reset
deno task docker db:dummy

# Once done,
deno task start

# To run tests
deno task test
```

# Migrating production

Deploys don't run migrations. Run them from a migrator container on the prod box. You'll need Docker running, AWS CLI credentials, `~/.ssh/vha.pem`, `.env.prod` in the repo root, and `VHA_AWS_IP` set to the prod box's address.

```shell
# Build the migrator from your current commit and push it to ECR
bash scripts/deploy/push_migrator.sh

# Open a shell in it on the prod box, connected to the prod database
bash scripts/deploy/migrator_shell.sh

# Then, inside the container
deno task db:migrate latest
deno task db:seed load
```

`migrator_shell.sh` lists the pushed migrators with their commit messages for you to pick from, unless you pass a tag. If the box is already running a different one, it stops and tells you how to remove it.

