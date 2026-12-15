#!/usr/bin/env bash
# Sets up XGlance from a fresh clone: installs Node.js 24 and pnpm 10 when they are missing, then the packages.
#   bash scripts/setup.sh           set up, then print the next commands
#   bash scripts/setup.sh --judge   set up, then build the extension and website and serve the website, as `pnpm judge` does

# Started with sh instead of bash, the script starts again under bash, which everything below needs.
if [ -z "${BASH_VERSION:-}" ]; then exec bash "$0" "$@"; fi
set -uo pipefail

SELF=${BASH_SOURCE[0]}
MODE=setup
case "${1:-}" in
  '') ;;
  --judge) MODE=judge ;;
  -h | --help)
    sed -n '3,4p' "$SELF" | sed 's/^#//'
    exit 0
    ;;
  *)
    printf 'Unknown option: %s\nUsage:\n' "$1"
    sed -n '3,4p' "$SELF" | sed 's/^#//'
    exit 2
    ;;
esac
cd "$(dirname "$SELF")/.." || exit 1

NVM_VERSION=v0.42.0
NODE_MAJOR=$(sed -n 's/.*"node": *"\([0-9][0-9]*\).*/\1/p' package.json 2>/dev/null | head -n 1)
PNPM_VERSION=$(sed -n 's/.*"packageManager": *"pnpm@\([0-9.]*\)".*/\1/p' package.json 2>/dev/null)
PNPM_MAJOR=${PNPM_VERSION%%.*}
NODE_FIX="Install Node.js $NODE_MAJOR from https://nodejs.org/en/download, then run this script again."
PNPM_FIX="Install pnpm $PNPM_MAJOR from https://pnpm.io/installation, then run this script again."
LOG=$(mktemp "${TMPDIR:-/tmp}/xglance-setup.XXXXXX")
STEP_PID=''
NEXT_HINT=''
TOTAL=3
ROW_INDEX=0
ROW_NAME=''
ROW_START=0

case "$(uname -s)" in
  Darwin) OS=macos OS_NAME="macOS ($(uname -m))" ;;
  MINGW* | MSYS* | CYGWIN*) OS=windows OS_NAME="Windows, Git Bash ($(uname -m))" ;;
  *)
    OS=linux OS_NAME="Linux ($(uname -m))"
    grep -qi microsoft /proc/version 2>/dev/null && OS_NAME="Linux on WSL ($(uname -m))"
    ;;
esac

# Colours and animation only on a terminal, and never when NO_COLOR is set (https://no-color.org).
if [ -t 1 ] && [ -z "${NO_COLOR:-}" ] && [ "${TERM:-}" != dumb ]; then
  LIVE=1
  GREEN=$'\033[38;5;113m' PURPLE=$'\033[38;5;141m' RED=$'\033[38;5;203m' YELLOW=$'\033[38;5;221m'
  BOLD=$'\033[1m' DIM=$'\033[2m' RESET=$'\033[0m' CLEAR=$'\r\033[K' HIDE_CURSOR=$'\033[?25l' SHOW_CURSOR=$'\033[?25h'
else
  LIVE=0
  GREEN='' PURPLE='' RED='' YELLOW='' BOLD='' DIM='' RESET='' CLEAR='' HIDE_CURSOR='' SHOW_CURSOR=''
fi
# Box lines, the spinner and check marks need a UTF-8 terminal; others get plain ASCII of the same width.
case "${LC_ALL:-}${LC_CTYPE:-}${LANG:-}" in
  *UTF-8* | *utf8* | *UTF8* | *utf-8*)
    FRAMES=(⠋ ⠙ ⠹ ⠸ ⠼ ⠴ ⠦ ⠧ ⠇ ⠏) TICK='✓' CROSS='✗' ARROW='›' MORE='…'
    TL='┌' TR='┐' BL='└' BR='┘' H='─' V='│'
    ;;
  *)
    FRAMES=('|' '/' '-' '\') TICK='+' CROSS='x' ARROW='>' MORE='...'
    TL='+' TR='+' BL='+' BR='+' H='-' V='|'
    ;;
esac
# The boxes are W characters wide inside, an odd width so the banner and tagline, both odd, centre exactly. A terminal
# narrower than a box gets the same lines without borders.
W=55
BOXED=0
[ "$(tput cols 2>/dev/null || echo 80)" -ge $((W + 4)) ] && BOXED=1

finish() {
  printf '%s' "$SHOW_CURSOR"
  rm -f "$LOG"
}
trap finish EXIT
# A background job in a script ignores Ctrl+C, so the running step is stopped here.
trap '[ -n "$STEP_PID" ] && kill "$STEP_PID" 2>/dev/null; printf "%s\n" "$SHOW_CURSOR"; exit 130' INT

pause() { [ "$LIVE" = 1 ] && sleep "$1"; }
repeat() {
  local i out=''
  for ((i = 0; i < $2; i++)); do out+=$1; done
  printf '%s' "$out"
}

box_edge() { [ "$BOXED" = 1 ] && printf '  %s%s%s%s%s\n' "$DIM" "$1" "$(repeat "$H" "$W")" "$2" "$RESET"; }
box_top() { box_edge "$TL" "$TR"; }
box_bottom() { box_edge "$BL" "$BR"; }

# One line in a box: `colored` starts `left` spaces in, and the right padding counts only its `width` visible characters.
box_raw() {
  local left=$1 colored=$2 width=$3
  if [ "$BOXED" = 1 ]; then
    printf '  %s%s%s%*s%s%*s%s%s%s\n' "$DIM" "$V" "$RESET" "$left" '' "$colored" $((W - left - width)) '' "$DIM" "$V" "$RESET"
  else
    printf '  %*s%s\n' "$left" '' "$colored"
  fi
}
box_text() { box_raw 2 "${2:-}$1$RESET" "${#1}"; }
box_center() { box_raw $(((W - ${#1}) / 2)) "${2:-}$1$RESET" "${#1}"; }
box_blank() { box_raw 0 '' 0; }
# A command and what it does, the commands in one column.
box_command() { box_raw 2 "$PURPLE$(printf '%-13s' "$1")$RESET$2" $((13 + ${#2})); }

banner() {
  local line left=$(((W - 43) / 2))
  printf '\n'
  box_top
  box_blank
  while IFS= read -r line; do
    line=$(printf '%-43s' "$line")
    box_raw "$left" "$GREEN$BOLD${line:0:6}$RESET$PURPLE$BOLD${line:6}$RESET" 43
    pause 0.04
  done <<'EOF'
__  __  ____  _
\ \/ / / ___|| |  __ _  _ __    ___   ___
 \  / | |  _ | | / _` || '_ \  / __| / _ \
 /  \ | |_| || || (_| || | | || (__ |  __/
/_/\_\ \____||_| \__,_||_| |_| \___| \___|
EOF
  box_blank
  box_center "Know the token at a glance." "$DIM"
  box_blank
  box_bottom
  printf '\n'
}

info() { printf '   %s%-8s%s %s\n' "$DIM" "$1" "$RESET" "$2"; }

# A step's line: its number, name, mark, and what it is doing or found. `end` is a newline once the step is settled; until
# then the line is drawn again in place.
draw_row() {
  printf '%s   %s[%d/%d]%s  %s%-9s%s  %s  %s%s' "$CLEAR" "$DIM" "$ROW_INDEX" "$TOTAL" "$RESET" "$BOLD" "$ROW_NAME" "$RESET" "$1" "$2" "${3:-}"
}

begin_row() {
  ROW_INDEX=$((ROW_INDEX + 1))
  ROW_NAME=$1
  ROW_START=$SECONDS
  [ "$LIVE" = 1 ] && draw_row "$PURPLE${FRAMES[0]}$RESET" "checking$MORE"
}

done_row() { draw_row "$GREEN$TICK$RESET" "$1" $'\n'; }

# How long the current step took, when it took a second or more.
took() {
  local seconds=$((SECONDS - ROW_START))
  [ "$seconds" -ge 1 ] && printf ' in %ss' "$seconds"
}

# Ends the run at the current step: the reason on its line, then the end of the failed command's output and how to go on.
fail_row() {
  local pad='          '
  draw_row "$RED$CROSS$RESET" "$RED$1$RESET" $'\n'
  if [ -s "$LOG" ]; then
    printf '\n%s%sLast lines of its output:%s\n' "$pad" "$DIM" "$RESET"
    tail -n 12 "$LOG" | while IFS= read -r line; do printf '%s%s%s%s %s\n' "$pad" "$DIM" "$V" "$RESET" "$line"; done
  fi
  [ -n "${2:-}" ] && printf '\n%s%s\n' "$pad" "$2"
  printf '\n'
  exit 1
}

# Runs a command beside a spinner on the current step's line; its output goes to the log and shows only when the step fails.
# With the spinner it runs in a background subshell, so whatever must change this shell's PATH runs again afterwards.
work() {
  local detail=$1 pid frame=0 status
  shift
  : >"$LOG"
  if [ "$LIVE" = 0 ]; then
    draw_row "$ARROW" "$detail$MORE" $'\n'
    "$@" >>"$LOG" 2>&1
    return
  fi
  printf '%s' "$HIDE_CURSOR"
  "$@" >>"$LOG" 2>&1 &
  pid=$!
  STEP_PID=$pid
  while kill -0 "$pid" 2>/dev/null; do
    draw_row "$PURPLE${FRAMES[frame % ${#FRAMES[@]}]}$RESET" "$detail$MORE"
    frame=$((frame + 1))
    sleep 0.08
  done
  wait "$pid"
  status=$?
  STEP_PID=''
  printf '%s' "$SHOW_CURSOR"
  return $status
}

node_major() { command -v node >/dev/null 2>&1 && node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo 0; }
pnpm_major() { command -v pnpm >/dev/null 2>&1 && pnpm --version 2>/dev/null | cut -d. -f1 || echo 0; }

# Downloads `url` to standard output with curl, or wget when there is no curl.
fetch() {
  if command -v curl >/dev/null 2>&1; then curl -fsSL "$1"; elif command -v wget >/dev/null 2>&1; then wget -qO- "$1"; else
    echo 'Neither curl nor wget is installed.'
    return 1
  fi
}

# nvm's scripts read unset variables, so they run with `set -u` off.
nvm_run() {
  set +u
  nvm "$@"
  local status=$?
  set -u
  return $status
}

# nvm's own default folder: $XDG_CONFIG_HOME/nvm when that is set, else ~/.nvm.
load_nvm() {
  if [ -z "${NVM_DIR:-}" ]; then
    if [ -n "${XDG_CONFIG_HOME:-}" ]; then NVM_DIR="$XDG_CONFIG_HOME/nvm"; else NVM_DIR="$HOME/.nvm"; fi
  fi
  export NVM_DIR
  [ -s "$NVM_DIR/nvm.sh" ] || return 1
  set +u
  # --no-use: loading nvm here would otherwise switch to the version in .nvmrc, before it is installed.
  # shellcheck disable=SC1091
  . "$NVM_DIR/nvm.sh" --no-use
  set -u
  command -v nvm >/dev/null 2>&1
}

# nvm's installer creates its folder without its parents, so they are made here first.
install_nvm() { mkdir -p "$NVM_DIR" && fetch "https://raw.githubusercontent.com/nvm-sh/nvm/$NVM_VERSION/install.sh" | bash; }

# macOS, Linux and WSL: Node.js through fnm when it is already in use, else nvm, installed in the home folder when it is missing.
# Both keep Node.js next to any other version. A default already set in nvm stays; a new nvm makes Node.js 24 its default.
node_unix() {
  if command -v fnm >/dev/null 2>&1; then
    work "installing Node.js $NODE_MAJOR with fnm" fnm install "$NODE_MAJOR" || fail_row "fnm could not install Node.js $NODE_MAJOR" "$NODE_FIX"
    eval "$(fnm env --shell bash)"
    fnm use "$NODE_MAJOR" >/dev/null 2>&1
    NEXT_HINT="In a new terminal, run fnm use in this folder."
    return
  fi
  if ! load_nvm; then
    work "installing nvm $NVM_VERSION" install_nvm || fail_row "nvm did not install" "$NODE_FIX"
    load_nvm || fail_row "nvm did not install" "$NODE_FIX"
    NEXT_HINT="Open a new terminal, so it finds Node.js and pnpm."
  fi
  work "installing Node.js $NODE_MAJOR with nvm" nvm_run install "$NODE_MAJOR" || fail_row "nvm could not install Node.js $NODE_MAJOR" "$NODE_FIX"
  nvm_run use "$NODE_MAJOR" >/dev/null
  if [ -z "$NEXT_HINT" ] && [ "$(nvm_run version default 2>/dev/null)" != "$(nvm_run version "$NODE_MAJOR" 2>/dev/null)" ]; then
    NEXT_HINT="In a new terminal, run nvm use in this folder."
  fi
}

# Windows: Node.js from winget's Node.js package for that major version, only where none is installed, since its installer
# would meet the other version in the same folder. Windows may ask for permission.
node_windows() {
  [ "$1" = 0 ] || fail_row "Node.js $(node --version) is installed; XGlance needs Node.js $NODE_MAJOR" "$NODE_FIX"
  command -v winget >/dev/null 2>&1 || fail_row "winget, Windows' package manager, is not available" "$NODE_FIX"
  work "installing Node.js $NODE_MAJOR with winget" winget install --id "OpenJS.NodeJS.$NODE_MAJOR" --exact --silent --accept-package-agreements --accept-source-agreements ||
    fail_row "winget could not install Node.js $NODE_MAJOR" "$NODE_FIX"
  PATH="$(cygpath -u "${ProgramFiles:-C:\\Program Files}")/nodejs:$PATH"
  export PATH
  NEXT_HINT="Open a new Git Bash window, so it finds Node.js."
}

ensure_node() {
  local found
  begin_row "Node.js"
  found=$(node_major)
  if [ "$found" = "$NODE_MAJOR" ]; then
    done_row "$(node --version)"
    return
  fi
  if [ "$OS" = windows ]; then node_windows "$found"; else node_unix; fi
  hash -r
  [ "$(node_major)" = "$NODE_MAJOR" ] || fail_row "Node.js $NODE_MAJOR is installed but not found first" "Open a new terminal and run this script again."
  done_row "$(node --version), installed$(took)"
}

# Puts npm's global folder, where `npm install --global` just put pnpm, first on the PATH.
use_npm_global() {
  local prefix
  prefix=$(npm prefix --global 2>/dev/null) || return 0
  if [ "$OS" = windows ]; then PATH="$(cygpath -u "$prefix"):$PATH"; else PATH="$prefix/bin:$PATH"; fi
  export PATH
}

install_pnpm_standalone() { fetch https://get.pnpm.io/install.sh | env PNPM_VERSION="$PNPM_VERSION" sh -; }

# pnpm switches itself to the exact version in package.json's packageManager, so any pnpm of the same major is enough. npm
# installs it first; when that fails outside Windows, pnpm's own installer puts it in the home folder.
ensure_pnpm() {
  begin_row "pnpm"
  if [ "$(pnpm_major)" = "$PNPM_MAJOR" ]; then
    done_row "$(pnpm --version)"
    return
  fi
  if work "installing pnpm $PNPM_VERSION with npm" npm install --global "pnpm@$PNPM_VERSION"; then
    use_npm_global
  elif [ "$OS" != windows ]; then
    work "installing pnpm $PNPM_VERSION with its own installer" install_pnpm_standalone || fail_row "pnpm did not install" "$PNPM_FIX"
    if [ -z "${PNPM_HOME:-}" ]; then
      if [ "$OS" = macos ]; then PNPM_HOME="$HOME/Library/pnpm"; else PNPM_HOME="${XDG_DATA_HOME:-$HOME/.local/share}/pnpm"; fi
    fi
    export PNPM_HOME PATH="$PNPM_HOME:$PATH"
    [ -n "$NEXT_HINT" ] || NEXT_HINT="Open a new terminal, so it finds pnpm."
  else
    fail_row "npm could not install pnpm" "$PNPM_FIX"
  fi
  hash -r
  [ "$(pnpm_major)" = "$PNPM_MAJOR" ] || fail_row "pnpm $PNPM_MAJOR is installed but not found first" "Open a new terminal and run this script again."
  done_row "$(pnpm --version), installed$(took)"
}

ensure_packages() {
  begin_row "Packages"
  work "installing with pnpm" pnpm install --frozen-lockfile || fail_row "pnpm install failed" "Run pnpm install here to see its whole output."
  done_row "installed$(took)"
}

summary() {
  printf '\n'
  box_top
  box_text "Ready" "$GREEN$BOLD"
  box_blank
  if [ "$MODE" = judge ]; then
    box_text "Building the extension and the website now."
    box_blank
    box_command "Website" "http://localhost:4173"
    box_command "Extension" "apps/extension/.output/chrome-mv3"
    box_command "Stop" "Ctrl+C"
  else
    box_command "pnpm judge" "build, then serve the website"
    box_command "pnpm build" "build and zip the extension"
  fi
  if [ -n "$NEXT_HINT" ]; then
    box_blank
    box_text "$NEXT_HINT" "$YELLOW"
  fi
  box_bottom
  printf '\n'
}

if [ -z "$NODE_MAJOR" ] || [ -z "$PNPM_VERSION" ]; then
  printf 'package.json does not name the Node.js and pnpm versions; run this script from the XGlance repository.\n'
  exit 1
fi
banner
info "System" "$OS_NAME"
info "Needs" "Node.js $NODE_MAJOR and pnpm $PNPM_MAJOR"
printf '\n'
pause 0.15
ensure_node
ensure_pnpm
ensure_packages
summary
if [ "$MODE" = judge ]; then
  pnpm judge
  exit $?
fi
