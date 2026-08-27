# OneKVM rathole Extension

English | [简体中文](README.zh-CN.md)

Lightweight rathole client for publishing local OneKVM ports through a self-hosted rathole server.

> **Build note:** Release packages are built by the OpenEmbedded recipes in
> `onekvm-distro`; this repository does not provide a standalone release build.

## Install and enable

```sh
onekvm-plugin-manager enable rathole
onekvm-plugin-manager disable rathole
```

## License

GNU General Public License v3.0, see [`LICENSE`](LICENSE). Upstream binaries
keep their own licenses.
