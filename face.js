import home from "./home-clean.png";

export async function loadHome(canvas) {
  const image = new Image();
  image.src = home;
  await image.decode();
  canvas.getContext("2d").drawImage(image, 0, 0);
}
