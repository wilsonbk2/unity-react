import { defineSceneComposition } from '../scene-runtime/sceneDefinition';

export const sceneComposition = defineSceneComposition({
  id: 'database',
  surfaces: [], // D5.1: particle-driven composition study; no XMB surface.
  particles: { enabled: true },
});

function DatabaseScene() {
    return (
        <div className="story-scene database-scene">
            <div className="scene-content">
                <span className="scene-eyebrow">03 / DATABASE</span>

                <h2>
                    Everything starts
                    <br />
                    with the data.
                </h2>

                <p>
                    Unity's application layer is supported by an underlying
                    relational architecture designed around the processes it
                    needs to support.
                </p>
            </div>

            <div className="database-visual">
                <div className="db-node db-core">
                    <strong>UNITY</strong>
                    <span>DATA ENGINE</span>
                </div>

                <div className="db-node db-one">
                    <strong>MODFORMS</strong>
                    <span>CORE DATA</span>
                </div>

                <div className="db-node db-two">
                    <strong>LINEITEMS</strong>
                    <span>RELATIONSHIPS</span>
                </div>

                <div className="db-node db-three">
                    <strong>TASKITEMS</strong>
                    <span>WORKFLOW</span>
                </div>

                <div className="db-node db-four">
                    <strong>USERS</strong>
                    <span>ACCESS</span>
                </div>

                <svg
                    className="database-connections"
                    viewBox="0 0 900 600"
                    preserveAspectRatio="none"
                >
                    <line x1="450" y1="300" x2="190" y2="130" />
                    <line x1="450" y1="300" x2="710" y2="130" />
                    <line x1="450" y1="300" x2="190" y2="470" />
                    <line x1="450" y1="300" x2="710" y2="470" />
                </svg>
            </div>
        </div>
    );
}

export default DatabaseScene;