SUMMARY = "OneKVM rathole client service extension"
HOMEPAGE = "https://github.com/rapiz1/rathole"
LICENSE = "GPL-3.0-only & Apache-2.0"
ONEKVM_EXTENSION_SOURCE ?= "${UNPACKDIR}/extension"
ONEKVM_EXTENSION_SOURCE_REV ?= "${ONEKVM_COMPONENT_SRCREV}"
do_compile[vardeps] += "ONEKVM_EXTENSION_SOURCE_REV"
LIC_FILES_CHKSUM = "\
    file://${ONEKVM_EXTENSION_SOURCE}/LICENSE;md5=1ebbd3e34237af26da5dc08a4e440464 \
    file://LICENSE;md5=e23fadd6ceef8c618fc1c65191d846fa \
"
PR = "r3"

ONEKVM_COMPONENT_GIT_URI ??= "git://github.com/onekvm/onekvm-extension-rathole.git;protocol=https;branch=main"
ONEKVM_COMPONENT_SRCREV ??= ""
SRC_URI = "\
    ${ONEKVM_COMPONENT_GIT_URI};name=extension;destsuffix=extension \
    git://github.com/rapiz1/rathole.git;protocol=https;nobranch=1;name=rathole;destsuffix=rathole \
    file://0001-time-0.3.29-rustc-1.80-e0282.patch;apply=no \
"
SRCREV_FORMAT = "extension_rathole"
SRCREV_extension = "${ONEKVM_COMPONENT_SRCREV}"
SRCREV_rathole = "ebb764ae53d7ffe4fcb45f83f7563bec5c74199d"
S = "${UNPACKDIR}/rathole"

require onekvm-extension-rathole-crates.inc

inherit cargo cargo-update-recipe-crates onekvm-extension

# Both Git fetches are complete source trees.  Neither one is a Git crate
# dependency from Cargo.lock, so cargo_common_do_patch_paths must not turn the
# non-Cargo extension tree into a package named "extension".
python cargo_common_do_patch_paths() {
    return
}

# Client-only: skip TLS/OpenSSL so the recipe matches the TCP-only UI.
CARGO_BUILD_FLAGS:append = " --no-default-features --features client"

DEPENDS += "json-c"
ONEKVM_EXTENSION_ID = "rathole"
ONEKVM_EXTENSION_API_VERSION = "2"
ONEKVM_EXTENSION_MANIFEST_TEMPLATE = "${ONEKVM_EXTENSION_SOURCE}/manifest.json.in"

PACKAGES = "${PN}-dbg rathole ${PN}"
FILES:${PN} = "\
    ${ONEKVM_EXTENSION_ROOT}/bin/onekvm-rathole-controller \
    ${ONEKVM_EXTENSION_ROOT}/manifest.json \
    ${ONEKVM_EXTENSION_ROOT}/web \
"
FILES:rathole = "${bindir}/rathole"
RDEPENDS:${PN} += "rathole onekvm-extension-dedicated-account"
RREPLACES:rathole += "${PN}-runtime (<= 1.0.0-r0)"
RCONFLICTS:rathole += "${PN}-runtime (<= 1.0.0-r0)"
INSANE_SKIP:${PN} += "already-stripped"
INSANE_SKIP:rathole += "already-stripped"
INSANE_SKIP:${PN}-dbg += "buildpaths"

do_compile:prepend() {
    time_parse="${CARGO_HOME}/bitbake/time-0.3.29/src/format_description/parse/mod.rs"
    if grep -q 'collect::<Result<Box<_>, _>>' "$time_parse" 2>/dev/null; then
        patch -p1 -d "${CARGO_HOME}/bitbake/time-0.3.29" \
            < "${UNPACKDIR}/0001-time-0.3.29-rustc-1.80-e0282.patch"
    fi
    if ! grep -q 'into_boxed_slice' "$time_parse"; then
        bbfatal "time 0.3.29 rustc 1.80 patch did not apply"
    fi

    install -d ${B}/bin
    ${CXX} ${CXXFLAGS} -I${STAGING_INCDIR} \
        ${ONEKVM_EXTENSION_SOURCE}/src/main.cpp ${STAGING_LIBDIR}/libjson-c.a -lm ${LDFLAGS} \
        -o ${B}/bin/onekvm-rathole-controller
}

do_install() {
    oe_runmake -C ${ONEKVM_EXTENSION_SOURCE} install \
        CONTROLLER_BINARY=${B}/bin/onekvm-rathole-controller \
        RUNTIME_BINARY=${B}/target/${RUST_HOST_SYS}/${BUILD_DIR}/rathole \
        DESTDIR=${D} PREFIX=${ONEKVM_EXTENSION_ROOT} BINDIR=${bindir} \
        VERSION=${PV} ARCH=${TARGET_ARCH}
}
