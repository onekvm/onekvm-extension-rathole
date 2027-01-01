#!/bin/sh
set -eu
binary=$1
test_root=${TMPDIR:-/tmp}/onekvm-rathole-$$
trap 'rm -rf "$test_root"' EXIT HUP INT TERM
mkdir -p "$test_root/config" "$test_root/data" "$test_root/sockets"
export ONEKVM_EXTENSION_SOCKET="$test_root/sockets"
printf '%s\n' '{"service_enabled":true,"remote_addr":"","token":"","transport":"tcp","services_json":"[{\"name\":\"onekvm-https\",\"type\":\"tcp\",\"local_addr\":\"127.0.0.1:443\"}]"}' >"$test_root/config/config.json"
run() { ONEKVM_EXTENSION_CONFIG="$test_root/config" ONEKVM_EXTENSION_DATA="$test_root/data" "$binary" --controller; }
printf '%s' '{"event":"enable","extension_id":"rathole","enabled":true}' | run | grep -q '"type":"remove_all"'
printf '%s\n' '{"service_enabled":true,"remote_addr":"rathole.example.com:2333","token":"secret","transport":"tcp","services_json":"[{\"name\":\"onekvm-https\",\"type\":\"tcp\",\"local_addr\":\"127.0.0.1:443\"}]"}' >"$test_root/config/config.json"
printf '%s' '{"event":"enable","extension_id":"rathole","enabled":true}' | run | grep -q '"name":"rathole"'
printf '%s' '{"event":"disable","extension_id":"rathole","enabled":false}' | run | grep -q '"type":"remove_all"'
printf '%s' '{"event":"invoke","extension_id":"rathole","enabled":true,"method":"status"}' | run | grep -q '"ready":true'
if ONEKVM_EXTENSION_CONFIG="$test_root/config" "$binary" --health; then
  echo "configured service reported healthy without a client" >&2
  exit 1
fi
mkdir -p "$test_root/bin"
cp "$binary" "$test_root/bin/onekvm-rathole-controller"
cat >"$test_root/bin/rathole" <<'EOF'
#!/bin/sh
printf '%s\n' "$@" >"$ONEKVM_EXTENSION_DATA/args"
EOF
chmod 0755 "$test_root/bin/rathole"
ONEKVM_EXTENSION_CONFIG="$test_root/config" ONEKVM_EXTENSION_DATA="$test_root/data" \
ONEKVM_RATHOLE="$test_root/bin/rathole" \
    "$test_root/bin/onekvm-rathole-controller" --run
grep -q -- "--client" "$test_root/data/args"
grep -q 'remote_addr = "rathole.example.com:2333"' "$test_root/sockets/generated/client.toml"
grep -q '\[client.services.onekvm-https\]' "$test_root/sockets/generated/client.toml"
[ "$(stat -c '%a' "$test_root/sockets/generated/client.toml")" = 600 ]
[ ! -e "$test_root/data/client.toml" ]
