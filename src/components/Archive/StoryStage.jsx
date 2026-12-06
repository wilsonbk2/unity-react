import { useMemo } from "react";

function clamp(value, min = 0, max = 1) {
    return Math.min(Math.max(value, min), max);
}

function range(progress, start, end) {
    return clamp((progress - start) / (end - start));
}

function lerp(a, b, amount) {
    return a + (b - a) * amount;
}

function ChaosVisual({ progress }) {
    const foundation = range(progress, 0.18, 0.38);

    const nodes = [
        {
            label: "ACCESS",
            x: -330,
            y: -150,
            rotation: -8,
        },
        {
            label: "SHAREPOINT",
            x: 310,
            y: -135,
            rotation: 6,
        },
        {
            label: "EXCEL",
            x: -370,
            y: 80,
            rotation: 7,
        },
        {
            label: "EMAIL",
            x: 350,
            y: 75,
            rotation: -5,
        },
        {
            label: "MANUAL",
            x: -20,
            y: 235,
            rotation: -3,
        },
    ];

    return (
        <div
            className="chaos-visual"
            style={{
                opacity: 1 - foundation,
                transform: `scale(${lerp(1, 0.65, foundation)})`,
            }}
        >
            <div className="chaos-core" />

            {nodes.map((node) => {
                const x = lerp(node.x, 0, foundation);
                const y = lerp(node.y, 0, foundation);
                const rotation = lerp(node.rotation, 0, foundation);

                return (
                    <div
                        key={node.label}
                        className="chaos-node"
                        style={{
                            transform: `translate(${x}px, ${y}px) rotate(${rotation}deg)`,
                        }}
                    >
                        {node.label}
                    </div>
                );
            })}

            <div
                className="chaos-lines"
                style={{
                    opacity: foundation,
                }}
            />
        </div>
    );
}

function FoundationVisual({ progress }) {
    const entrance = range(progress, 0.20, 0.40);
    const exit = range(progress, 0.58, 0.72);

    const visibility = Math.min(entrance, 1 - exit);

    const systems = [
        { label: "DATA", angle: -90 },
        { label: "APPLICATION", angle: 0 },
        { label: "AUTOMATION", angle: 90 },
        { label: "REPORTING", angle: 180 },
    ];

    return (
        <div
            className="foundation-visual"
            style={{
                opacity: visibility,
                transform: `
                    scale(${lerp(0.65, 1, entrance)})
                    rotate(${lerp(-10, 0, entrance)}deg)
                `,
            }}
        >
            <div className="foundation-orbit orbit-one" />
            <div className="foundation-orbit orbit-two" />
            <div className="foundation-orbit orbit-three" />

            <div className="foundation-core">
                <span>UNITY</span>
                <small>SYSTEM CORE</small>
            </div>

            {systems.map((system) => {
                const radians = (system.angle * Math.PI) / 180;

                const radius = 220;

                return (
                    <div
                        key={system.label}
                        className="foundation-node"
                        style={{
                            transform: `
                                translate(
                                    ${Math.cos(radians) * radius}px,
                                    ${Math.sin(radians) * radius}px
                                )
                            `,
                        }}
                    >
                        {system.label}
                    </div>
                );
            })}
        </div>
    );
}

function DatabaseVisual({ progress }) {
    const entrance = range(progress, 0.58, 0.78);

    const nodes = [
        {
            label: "MODFORMS",
            x: -280,
            y: -120,
        },
        {
            label: "LINEITEMS",
            x: 270,
            y: -120,
        },
        {
            label: "TASKITEMS",
            x: -270,
            y: 125,
        },
        {
            label: "USERS",
            x: 275,
            y: 125,
        },
    ];

    return (
        <div
            className="database-visual"
            style={{
                opacity: entrance,
                transform: `
                    translateY(${lerp(100, 0, entrance)}px)
                    scale(${lerp(0.75, 1, entrance)})
                `,
            }}
        >
            <div className="database-core">
                <div className="database-core-top">
                    SQL SERVER
                </div>

                <div className="database-core-main">
                    UNITY
                </div>

                <div className="database-core-bottom">
                    DATA ENGINE
                </div>
            </div>

            <div className="database-connections">
                {nodes.map((node) => (
                    <div
                        key={node.label}
                        className="database-node"
                        style={{
                            transform: `translate(${node.x}px, ${node.y}px)`,
                        }}
                    >
                        {node.label}
                    </div>
                ))}
            </div>
        </div>
    );
}

function StoryStage({ progress }) {
    const chaosOpacity = 1 - range(progress, 0.12, 0.35);
    const foundationOpacity =
        Math.min(range(progress, 0.20, 0.42), 1 - range(progress, 0.60, 0.76));
    const databaseOpacity = range(progress, 0.60, 0.82);

    const copy = useMemo(() => {
        if (progress < 0.34) {
            return {
                eyebrow: "01 / THE PROBLEM",
                title: "Before Unity,",
                emphasis: "everything was connected.",
                description:
                    "But not necessarily in the way an enterprise system should be.",
            };
        }

        if (progress < 0.67) {
            return {
                eyebrow: "02 / THE FOUNDATION",
                title: "Turn the chaos",
                emphasis: "into a system.",
                description:
                    "Unity was designed as an interconnected platform rather than another isolated application.",
            };
        }

        return {
            eyebrow: "03 / THE DATABASE",
            title: "Everything starts",
            emphasis: "with the data.",
            description:
                "A structured SQL architecture becomes the foundation for applications, automation, reporting, and everything built on top.",
        };
    }, [progress]);

    return (
        <div className="story-scroll-space">
            <div className="story-viewport">
                <div className="story-background">
                    <div className="story-grid" />
                    <div className="story-glow story-glow-one" />
                    <div className="story-glow story-glow-two" />
                </div>

                <div className="story-copy">
                    <div className="story-eyebrow">{copy.eyebrow}</div>

                    <h1>
                        {copy.title}
                        <br />
                        <span>{copy.emphasis}</span>
                    </h1>

                    <p>{copy.description}</p>
                </div>

                <div
                    className="story-visual-layer"
                    style={{ opacity: chaosOpacity }}
                >
                    <ChaosVisual progress={progress} />
                </div>

                <div
                    className="story-visual-layer"
                    style={{ opacity: foundationOpacity }}
                >
                    <FoundationVisual progress={progress} />
                </div>

                <div
                    className="story-visual-layer"
                    style={{ opacity: databaseOpacity }}
                >
                    <DatabaseVisual progress={progress} />
                </div>

                <div className="story-scroll-hint">
                    <span>SCROLL TO EXPLORE</span>
                    <div />
                </div>
            </div>
        </div>
    );
}

export default StoryStage;