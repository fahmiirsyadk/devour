{
  description = "Devour — single-binary observability and uptime monitoring in ~16 MB RAM";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      version = "0.2.1";
      systems = {
        "x86_64-linux" = {
          asset = "devour-linux-x86_64";
          sha256 = "795885bcec00c2b860a7dce4987ab0ba5bb04f2cad55dd02308a33baf5df4845";
        };
        "aarch64-linux" = {
          asset = "devour-linux-arm64";
          sha256 = "42cdf90243c53cefa99211a371d5580a5d6a27e1d400b28744e213685bcc30f0";
        };
        "aarch64-darwin" = {
          asset = "devour-macos-arm64";
          sha256 = "deb5fd6d8a9802a0c13fd1d1f5608288e39b30b7ee433e21457649779067c7ae";
        };
      };
      forAllSystems = f: nixpkgs.lib.genAttrs (builtins.attrNames systems) (system: f system systems.${system});
    in {
      packages = forAllSystems (system: spec:
        let
          pkgs = nixpkgs.legacyPackages.${system};
        in {
          default = pkgs.stdenvNoCC.mkDerivation {
            pname = "devour";
            inherit version;
            src = pkgs.fetchurl {
              url = "https://github.com/fahmiirsyadk/devour/releases/download/v${version}/${spec.asset}";
              inherit (spec) sha256;
            };
            dontUnpack = true;
            installPhase = ''
              mkdir -p $out/bin
              cp $src $out/bin/devour
              chmod +x $out/bin/devour
            '';
            meta = with pkgs.lib; {
              description = "Single-binary observability (logs, traces, metrics, profiles, uptime, Sentry ingest)";
              homepage = "https://fahmiirsyadk.github.io/devour/";
              license = licenses.mit;
              platforms = builtins.attrNames systems;
              mainProgram = "devour";
            };
          };
        });

      apps = forAllSystems (system: _: {
        default = {
          type = "app";
          program = "${self.packages.${system}.default}/bin/devour";
        };
      });
    };
}
