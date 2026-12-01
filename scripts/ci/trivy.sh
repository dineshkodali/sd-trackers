#!/usr/bin/env bash
# Runs Trivy from its official container (no third-party action) and surfaces any tool error as a GitHub annotation.
# Usage: scripts/ci/trivy.sh fs|image <target> <report-file>
# Findings at HIGH/CRITICAL are reported in the file and the job summary; CRITICAL findings fail the job.
set -uo pipefail
mode="$1"; target="$2"; report="$3"
IMG="aquasec/trivy:0.58.2"
common=(-e TRIVY_DB_REPOSITORY=public.ecr.aws/aquasecurity/trivy-db:2 -e TRIVY_JAVA_DB_REPOSITORY=public.ecr.aws/aquasecurity/trivy-java-db:1 -e TRIVY_CACHE_DIR=/cache -v "$HOME/.trivy-cache:/cache")
mkdir -p "$HOME/.trivy-cache"
if [ "$mode" = "fs" ]; then
  mounts=(-v "$PWD:/src:ro"); args=(fs --scanners vuln,secret,misconfig --skip-dirs node_modules,application-map,design /src)
else
  mounts=(-v /var/run/docker.sock:/var/run/docker.sock -v "$PWD:/src:ro"); args=(image "$target")
fi
run() { docker run --rm "${common[@]}" "${mounts[@]}" "$IMG" "$@"; }

run "${args[@]:0:1}" --ignorefile /src/.trivyignore --severity HIGH,CRITICAL --ignore-unfixed --format table "${args[@]:1}" > "$report" 2> trivy.err
rc=$?
if [ $rc -ne 0 ]; then echo "::error title=Trivy failed to run::$(tail -4 trivy.err | tr '\n' ' ' | cut -c1-400)"; exit 1; fi
{ echo "### Trivy $mode scan (HIGH and CRITICAL, fixed vulnerabilities only)"; echo '```'; head -c 6000 "$report"; echo '```'; } >> "${GITHUB_STEP_SUMMARY:-/dev/null}"

# Gate: CRITICAL only
if [ "$mode" = "fs" ]; then gate=(fs --scanners vuln,secret --skip-dirs node_modules,application-map,design --ignorefile /src/.trivyignore --severity CRITICAL --ignore-unfixed --exit-code 1 /src)
else gate=(image --ignorefile /src/.trivyignore --severity CRITICAL --ignore-unfixed --exit-code 1 "$target"); fi
run "${gate[@]}" > trivy-gate.txt 2> trivy-gate.err
grc=$?
if [ $grc -eq 1 ]; then echo "::error title=Trivy: CRITICAL findings::$(grep -E 'CRITICAL|Total' trivy-gate.txt | head -5 | tr '\n' ' ' | cut -c1-400)"; exit 1; fi
if [ $grc -ne 0 ]; then echo "::error title=Trivy gate failed to run::$(tail -4 trivy-gate.err | tr '\n' ' ' | cut -c1-400)"; exit 1; fi
echo "Trivy $mode: no CRITICAL findings"
