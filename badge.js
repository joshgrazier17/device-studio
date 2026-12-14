import * as T from "three";
import { alloy } from "./materials";

export function badge(mesh, metal, phone, back) {
  const ink = alloy(metal.uniforms, 7);
  const s = new T.Shape();
  s.moveTo(40, 58);
  s.bezierCurveTo(30, 70, 23, 71, 10, 67);
  s.bezierCurveTo(0, 63, 1, 62, -10, 66);
  s.bezierCurveTo(-25, 73, -40, 62, -42, 44);
  s.bezierCurveTo(-45, 23, -31, -6, -20, -10);
  s.bezierCurveTo(-13, -12, -8, -6, 0, -6);
  s.bezierCurveTo(9, -6, 13, -12, 20, -10);
  s.bezierCurveTo(28, -8, 37, 7, 42, 19);
  s.bezierCurveTo(27, 24, 21, 45, 40, 58);
  const leaf = new T.Shape();
  leaf.moveTo(0, 70);
  leaf.bezierCurveTo(-1, 81, 9, 93, 21, 94);
  leaf.bezierCurveTo(21, 83, 13, 70, 0, 70);
  const g = new T.ShapeGeometry([s, leaf], 40);
  g.translate(0, -42, 0);
  g.scale((phone ? 0.3264 : 0.285) / 84, (phone ? 0.4008 : 0.351) / 104, 1);
  g.rotateY(Math.PI);
  g.rotateZ(Math.PI / 2);
  mesh(g, ink, phone ? 0.324 : -0.029, 0, back - (phone ? 0.0054 : 0.00035));
}
