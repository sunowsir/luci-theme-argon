#
# Copyright (C) 2008-2019 Jerrykuku
#
# This is free software, licensed under the Apache License, Version 2.0 .
#

include $(TOPDIR)/rules.mk

LUCI_TITLE:=Argon Theme
# The wallpaper script downloads with curl and falls back to wget. Both need
# TLS support, and flock serialises the download work.
LUCI_DEPENDS:=+luci-base +wget-ssl +ca-bundle +curl +jsonfilter \
	+ucode-mod-math +flock +coreutils +coreutils-timeout
# The version follows the upstream release whose design this fork is based
# on. The release date distinguishes the fork's own builds.
PKG_VERSION:=3.2.1
PKG_RELEASE:=20261210
PKG_LICENSE:=Apache-2.0

CONFIG_LUCI_CSSTIDY:=
# Ship the template source instead of precompiled bytecode. The bytecode
# format depends on the ucode build of the SDK and would tie the package to
# one firmware release.
CONFIG_LUCI_UTMIN:=
LUCI_MINIFY_UT:=0

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
