import { config } from '@vue/test-utils';
import { createVuetify } from 'vuetify';

// jsdom lacks ResizeObserver, Vuetify's layout and overlay code needs it
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver;

// jsdom lacks visualViewport, Vuetify's menu positioning listens to it
globalThis.visualViewport ??= Object.assign(new EventTarget(), {
  width: 1024,
  height: 768,
  scale: 1,
  offsetLeft: 0,
  offsetTop: 0,
  pageLeft: 0,
  pageTop: 0,
  onresize: null,
  onscroll: null,
  onscrollend: null,
}) as unknown as VisualViewport;

config.global.plugins = [createVuetify()];
