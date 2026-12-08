<script setup lang="ts">
import { atoms, cssVars, cx } from "#styles";
import local from "./unlayered-probe.module.css";
</script>

<template>
  <p :class="atoms.layerProbe" data-probe="layered">layered</p>
  <p :class="cx(atoms.layerProbe, local.probe)" data-probe="unlayered-wins">unlayered</p>
  <p :class="local.probe" :style="cssVars({ '--probe-gap': '4px' })" data-probe="css-vars">vars</p>
</template>
