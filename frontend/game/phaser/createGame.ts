import * as Phaser from "phaser";
import { useGame } from "@/game/store";
import { CityScene } from "./CityScene";
import { RoomScene } from "./RoomScene";

export function createGame(parent: HTMLElement) {
  const portrait = parent.clientWidth / parent.clientHeight < 1;
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: portrait ? 288 : 480,
    height: portrait ? 360 : 270,
    backgroundColor: "#14231e",
    banner: false,
    pixelArt: true,
    roundPixels: true,
    antialias: false,
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    physics: {
      default: "arcade",
      arcade: { gravity: { x: 0, y: 0 } },
    },
    scene: [CityScene, RoomScene],
    audio: { noAudio: true },
  });
}

export function enterWorld(game: Phaser.Game, phase: ReturnType<typeof useGame.getState>["phase"]) {
  const show = () => {
    const state = useGame.getState();
    if (phase !== state.phase) return;
    game.scene.stop("room");
    game.scene.stop("city");
    const place = state.save?.place;
    if (phase === "play" && place?.kind === "room") {
      game.scene.start("room", { room: place.id, at: place });
    } else if (phase === "play" && place?.kind === "city") {
      game.scene.start("city", { at: place });
    } else {
      game.scene.start("city");
    }
  };
  if (game.scene.isBooted) show();
  else game.events.once(Phaser.Core.Events.READY, show);
}
