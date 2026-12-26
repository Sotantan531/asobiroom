import test from 'node:test';
import assert from 'node:assert/strict';
import { Texture, TextureLoader, DataTexture, SRGBColorSpace } from 'three';
import { stageMaterial } from '../../src/mini/feature/stage/mesh';

for (const leave of [false, true]) {
  test(
    'Delayed surface atlas ' + (leave ? 'is released after exit' : 'preserves vertex colours until ready'),
    (t) => {
      const atlas = new Texture<HTMLImageElement>();
      let receive: (value: Texture<HTMLImageElement>) => void;
      t.mock.method(TextureLoader.prototype, 'load', (_url: string, ready: typeof receive) => {
        receive = ready;
        return atlas;
      });
      let freed = 0,
        replaced = 0;
      atlas.addEventListener('dispose', () => {
        freed++;
      });
      const mat = stageMaterial(2);
      const placeholder = mat.map;
      assert.ok(placeholder instanceof DataTexture);
      placeholder.addEventListener('dispose', () => {
        replaced++;
      });
      assert.deepEqual(Array.from(placeholder.image.data as Uint8Array), [255, 255, 255, 255]);
      if (leave) {
        mat.dispose();
        placeholder.dispose();
      }
      receive!(atlas);
      assert.equal(replaced, 1);
      if (leave) {
        assert.equal(freed, 1);
        assert.equal(mat.map, placeholder);
      } else {
        assert.equal(mat.map, atlas);
        assert.equal(atlas.colorSpace, SRGBColorSpace);
        assert.equal(atlas.anisotropy, 4);
        assert.equal(freed, 0);
        mat.dispose();
        atlas.dispose();
      }
    },
  );
}
