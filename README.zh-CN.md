# OneKVM rathole 扩展

[English](README.md) | 简体中文

轻量 rathole 客户端，把本机 OneKVM 端口转到自建 rathole 服务端。

> **构建说明：** 正式软件包由 `onekvm-distro` 中的 OE 配方构建；本仓库不提供
> 独立的正式构建流程。

## 安装与启用

```sh
onekvm-plugin-manager enable rathole
onekvm-plugin-manager disable rathole
```

## 许可证

GNU General Public License v3.0，见 [`LICENSE`](LICENSE)。随包提供的上游二进制
继续使用各自许可证。
