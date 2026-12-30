{
  description = "Devour — single-binary observability and uptime monitoring in ~16 MB RAM";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
  };

  outputs = { self, nixpkgs }:
    let
      version = "0.1.3";
      systems = {
        "x86_64-linux" = {
          asset = "devour-linux-x86_64";
          sha256 = "20e7f64c7d8fdfdd0a5d9f80d37c41d53b8acf334b99372435459821b93e93ad";
        };
        "aarch64-linux" = {
          asset = "devour-linux-arm64";
          sha256 = "689ba4ab561df42d662cc024e4337124c08dd96f62652099c39fb959936da66c";
        };
        "aarch64-darwin" = {
          asset = "devour-macos-arm64";
          sha256 = "a504fdcbdca62da83a4cba720bd8183f0fc401e5c7e7695afac4f559d9a8734b";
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
