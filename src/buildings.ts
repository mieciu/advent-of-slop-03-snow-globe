import { Group, Mesh } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import townUrl from './data/waterfront-buildings.glb?url';

/** Surveyed roofs and walls, with local ground at y=0 and 116 metres per scene unit. */
export async function createBuildings(): Promise<Group> {
  const { scene } = await new GLTFLoader().loadAsync(townUrl);
  scene.name = 'Surveyed waterfront buildings';
  scene.traverse((object) => {
    if (object instanceof Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
    }
  });
  return scene;
}
