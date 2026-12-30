{
  description = "Devour — single-binary observability and uptime monitoring in ~16 MB RAM";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      version = "0.2.0";
      systems = {
        "x86_64-linux" = {
          asset = "devour-linux-x86_64";
          sha256 = "c6ba769cb3cd2b5bdea052710dd009e92f790cf991d449018b00bf990e2ddd13";
        };
        "aarch64-linux" = {
          asset = "devour-linux-arm64";
          sha256 = "143871cfb3d08a9b522a56409d8d88c5c6ac2e3c5bad27a3d04de9ca7e3c38a4";
        };
        "aarch64-darwin" = {
          asset = "devour-macos-arm64";
          sha256 = "0e28a40058ae581ebc64b73e9330514ef48f8b823381f2dee401b4916fffc400";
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
