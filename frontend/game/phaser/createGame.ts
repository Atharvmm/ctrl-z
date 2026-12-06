import Phaser from "phaser";
import { useGame } from "@/game/store";
import { CityScene } from "./CityScene";
import { RoomScene } from "./RoomScene";

export function createGame(parent: HTMLElement) {
  return new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: 480,
    height: 270,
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

export function enterWorld(game: Phaser.Game) {
  const save = useGame.getState().save;
  if (!save) return;
  if (save.place.kind === "room") {
    game.scene.stop("city");
    game.scene.start("room", { room: save.place.id });
  } else {
    game.scene.stop("room");
    game.scene.start("city", { at: { x: save.place.x, y: save.place.y } });
  }
}
