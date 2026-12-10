#
# Configuration page of the Argon theme.
#
# The theme itself lives in the luci-theme-argon package. This package holds
# the page that configures it and the translations of its options.
#

include $(TOPDIR)/rules.mk

PKG_NAME:=luci-app-argon-config
PKG_VERSION:=3.2.1
PKG_RELEASE:=20261210
PKG_MAINTAINER:=sun.wang <sunowsir@outlook.com>

LUCI_TITLE:=LuCI app for Argon theme configuration
LUCI_PKGARCH:=all
LUCI_DEPENDS:=+luci-theme-argon
# The message domain stays argon-config, so the existing catalogues and the
# language package names (luci-i18n-argon-config-*) keep working.
LUCI_BASENAME:=argon-config

# LuCI derives the translation version from this package. Keep release builds
# deterministic even when the package directory has no Git history, and lead it
# with the release date: the catalogues of earlier builds carried a
# date-derived version such as "26.097.64555~a7d8c91", which sorts above a bare
# "3.2.1" and would make a normal upgrade look like a downgrade.
PKG_PO_VERSION:=$(PKG_RELEASE).$(PKG_VERSION)

define Package/$(PKG_NAME)/conffiles
/etc/config/argon
endef

# The catalogues in po/ are compiled by luci.mk into the i18n directory of
# LuCI. No own Build/Compile step is needed, and defining one would replace
# the step of luci.mk and leave every language untranslated.

include $(TOPDIR)/feeds/luci/luci.mk

# call BuildPackage - OpenWrt buildroot signature
