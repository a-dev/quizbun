import { atoms, cssVars, cx } from "#styles";

import local from "./unlayered-probe.module.css";

export default function Page() {
  return (
    <main>
      <p className={atoms.layerProbe} data-probe="layered">
        layered
      </p>
      <p className={cx(atoms.layerProbe, local.probe)} data-probe="unlayered-wins">
        unlayered
      </p>
      <p className={local.probe} style={cssVars({ "--probe-gap": "4px" })} data-probe="css-vars">
        vars
      </p>
    </main>
  );
}
