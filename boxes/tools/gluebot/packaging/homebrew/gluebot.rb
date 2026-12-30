# Template Homebrew formula for podboxes/homebrew-tap (Formula/gluebot.rb).
#
# Replace VERSION and the SHA256 values with the output from SHA256SUMS on
# the corresponding GitHub Release: https://github.com/podboxes/podbox/releases
#
# Users install with:
#   brew install podboxes/tap/gluebot

class Gluebot < Formula
  desc "Flat-file agent board, workflow roles, and stdio MCP server"
  homepage "https://github.com/podboxes/podbox"
  version "0.1.0"
  license "AGPL-3.0-only"

  on_macos do
    if Hardware::CPU.arm?
      url "https://github.com/podboxes/podbox/releases/download/gluebot-v#{version}/gluebot-#{version}-darwin-arm64.tar.gz"
      sha256 "REPLACE_WITH_DARWIN_ARM64_SHA256"
    else
      url "https://github.com/podboxes/podbox/releases/download/gluebot-v#{version}/gluebot-#{version}-darwin-x86_64.tar.gz"
      sha256 "REPLACE_WITH_DARWIN_X86_64_SHA256"
    end
  end

  on_linux do
    if Hardware::CPU.arm?
      url "https://github.com/podboxes/podbox/releases/download/gluebot-v#{version}/gluebot-#{version}-linux-arm64.tar.gz"
      sha256 "REPLACE_WITH_LINUX_ARM64_SHA256"
    else
      url "https://github.com/podboxes/podbox/releases/download/gluebot-v#{version}/gluebot-#{version}-linux-x86_64.tar.gz"
      sha256 "REPLACE_WITH_LINUX_X86_64_SHA256"
    end
  end

  def install
    bin.install "gluebot"
  end

  test do
    assert_match "gluebot #{version}", shell_output("#{bin}/gluebot --version")
  end
end
