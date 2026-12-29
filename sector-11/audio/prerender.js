import { render } from './foley.js';

self.onmessage = ({data:{ names,rate }}) => {
  for (const name of names) {
    const { channels,rate:hz } = render(name,rate);
    self.postMessage({name,channels,rate:hz}, channels.map(buf => buf.buffer));
  }
  self.close();
};
