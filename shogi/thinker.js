import { cpuChoose } from './rules.js?v=20261220';
self.onmessage = ({ data }) => {
  self.postMessage({ id: data.id, move: cpuChoose(data.position, data.level) });
};
