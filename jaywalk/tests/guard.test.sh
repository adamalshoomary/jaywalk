#!/bin/bash
# Tests guard/rm. Nothing is deleted: the rm behind the guard is a stand-in that prints its paths and stops.
# Usage: bash tests/guard.test.sh
cd "$(dirname "$0")/.." || exit 1
guard=$PWD/guard
work=$(mktemp -d) || exit 1
work=$(cd -P "$work" && pwd -P)
mkdir -p "$work/stub" "$work/home/Documents" "$work/home/Library" "$work/home/Pictures" "$work/home/code/app/out" "$work/scratch/shots"
touch "$work/home/a.txt" "$work/home/.zshrc" "$work/home/.gitconfig" "$work/scratch/shots/1.png" "$work/scratch/shots/2.png"
ln -s "$work/home" "$work/scratch/link-to-home"
printf '#!/bin/sh\necho "REACHED $*"\nexit 0\n' > "$work/stub/rm"
chmod +x "$work/stub/rm"

# The stand-in must be what the guard finds. Without this check a test could reach the real rm.
export PATH="$work/stub:/usr/bin:/bin"
export HOME="$work/home"
probe=$("$guard/rm" "$work/scratch/none/x" 2>&1)
case "$probe" in "REACHED "*) ;; *) echo "stand-in not found, stopping: $probe"; exit 1 ;; esac

real_home=$(eval "echo ~$(id -un)")
pass=0
fail=0
# want <refused|passed> <name> <shell> <command>
want() {
  out=$(cd "$work/scratch" && "$3" -c "export PATH='$guard':\"\$PATH\"; function rm { '$guard/rm' \"\$@\"; }
$4" 2>&1)
  case "$out" in
    *REACHED*) got=passed ;;
    *'rm: refused'*) got=refused ;;
    *) got="neither: $out" ;;
  esac
  if [ "$got" = "$1" ]; then pass=$((pass + 1)); else fail=$((fail + 1)); echo "FAIL [$3] $2: wanted $1, got $got"; fi
}

for sh in bash zsh; do
  want refused 'empty variable, glob' $sh 'EMPTY=; rm -rf "$EMPTY"/*'
  want refused 'unset variable, trailing slash' $sh 'rm -rf "$NOT_SET_HERE"/'
  want refused 'empty variable, then a top folder' $sh 'rm -rf "$NOT_SET_HERE/Users"'
  want refused 'empty variable, then a missing top folder' $sh 'rm -rf "$NOT_SET_HERE/mnt-none"'
  want refused 'root' $sh 'rm -rf /'
  want refused 'root, many slashes' $sh 'rm -rf ///'
  want refused 'root with dots' $sh 'rm -rf /usr/..'
  want refused 'home by tilde' $sh 'rm -rf ~'
  want refused 'home by HOME' $sh 'rm -rf "$HOME"'
  want refused 'home, trailing slash' $sh 'rm -rf ~/'
  want refused 'home, dot' $sh 'rm -rf ~/.'
  want refused 'home, through a child and back' $sh 'rm -rf ~/Documents/..'
  want refused 'the real home of the account' $sh "rm -rf '$real_home'"
  want refused 'the real home when HOME is changed' $sh "HOME=/tmp; rm -rf '$real_home'"
  want refused 'the real home through /System/Volumes/Data' $sh "rm -rf '/System/Volumes/Data$real_home'"
  want refused 'the real home in capitals' $sh "rm -rf '$(echo "$real_home" | tr '[:lower:]' '[:upper:]')'"
  want refused 'the folder that holds the home' $sh 'rm -rf ~/..'
  want refused '/Users' $sh 'rm -rf /Users'
  want refused 'everything in home' $sh 'rm -rf ~/*'
  want refused 'everything in home, from inside' $sh 'cd ~ && rm -rf *'
  want refused 'every folder in home' $sh 'rm -rf ~/*/'
  want refused 'every hidden file in home' $sh 'rm -rf ~/.[!.]*'
  want refused 'home through a link with a slash' $sh 'rm -rf link-to-home/'
  want refused 'home, from inside it' $sh 'cd ~ && rm -rf ./'
  want refused 'a good path and home together' $sh 'rm -rf shots ~'
  want refused 'home after --' $sh 'rm -rf -- ~'
  want refused 'inside sh -c' $sh "sh -c 'rm -rf \"\$1\"/*' _ ''"
  want refused 'through xargs' $sh 'echo ~ | xargs rm -rf'
  want refused 'through find -exec' $sh 'find ~ -maxdepth 0 -exec rm -rf {} +'
  want refused 'with a backslash' $sh '\rm -rf ~'
  want refused 'with command' $sh 'command rm -rf ~'
  want refused 'through env' $sh 'env rm -rf ~'
  want refused 'by which' $sh 'eval "$(command -v rm)" -rf ~ 2>&1'
  want refused 'the top of another drive' $sh 'rm -rf "/System/Volumes/Data"'

  want passed 'scratch pictures by variable' $sh 'SP=$PWD/shots; rm -f $SP/*.png'
  want passed 'a scratch folder' $sh 'rm -rf shots'
  want passed 'a scratch folder by full path' $sh "rm -rf '$work/scratch/shots'"
  want passed 'everything in a scratch folder' $sh 'O=shots; rm -rf "$O"/*'
  want passed 'the folder the command runs in' $sh 'rm -rf "$PWD"'
  want passed 'one folder in home' $sh 'rm -rf ~/Documents'
  want passed 'one hidden file in home' $sh 'rm -f ~/.zshrc'
  want passed 'a folder deep in home' $sh 'rm -rf ~/code/app/out'
  want passed 'the link to home, with home kept' $sh 'rm -f link-to-home'
  want passed 'a path that does not exist' $sh 'rm -rf none/at/all'
  want passed 'something in /tmp' $sh 'rm -rf /tmp/none-here-q43'
  want passed 'a name with spaces' $sh 'rm -rf "a b  c"'
done

echo "guard: $pass passed, $fail failed"
case "$work" in */tmp.*) /bin/rm -rf -- "${work:?}" ;; esac
[ "$fail" = 0 ]
