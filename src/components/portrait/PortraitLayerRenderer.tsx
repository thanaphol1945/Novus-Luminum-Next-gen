import React, { useEffect, useState } from 'react';
import type {
  MouthShapeKey,
  PortraitLayerKey,
  PortraitLayerSpec,
  PortraitManifest,
} from '../../utils/portraitAnimation/types';

export interface PortraitLayerDomRefs {
  bodyGroup: HTMLDivElement | null;
  headGroup: HTMLDivElement | null;
  backHair: HTMLDivElement | null;
  ponytail: HTMLDivElement | null;
  twintailLeft: HTMLDivElement | null;
  twintailRight: HTMLDivElement | null;
  hairTips: HTMLDivElement | null;
  body: HTMLDivElement | null;
  neck: HTMLDivElement | null;
  head: HTMLDivElement | null;
  eyesOpen: HTMLDivElement | null;
  irisLeft: HTMLDivElement | null;
  irisRight: HTMLDivElement | null;
  eyesClosed: HTMLDivElement | null;
  eyelidLeftOverlay: HTMLDivElement | null;
  eyelidRightOverlay: HTMLDivElement | null;
  eyebrows: HTMLDivElement | null;
  mouthGroup: HTMLDivElement | null;
  mouthShapeEls: Partial<Record<MouthShapeKey, HTMLImageElement | null>>;
  blushOverlay: HTMLDivElement | null;
  leftHair: HTMLDivElement | null;
  rightHair: HTMLDivElement | null;
  frontHair: HTMLDivElement | null;
  accessories: HTMLDivElement | null;
}

export function createEmptyLayerDomRefs(): PortraitLayerDomRefs {
  return {
    bodyGroup: null,
    headGroup: null,
    backHair: null,
    ponytail: null,
    twintailLeft: null,
    twintailRight: null,
    hairTips: null,
    body: null,
    neck: null,
    head: null,
    eyesOpen: null,
    irisLeft: null,
    irisRight: null,
    eyesClosed: null,
    eyelidLeftOverlay: null,
    eyelidRightOverlay: null,
    eyebrows: null,
    mouthGroup: null,
    mouthShapeEls: {},
    blushOverlay: null,
    leftHair: null,
    rightHair: null,
    frontHair: null,
    accessories: null,
  };
}

interface PortraitLayerRendererProps {
  manifest: PortraitManifest;
  alt: string;
  domRefs: React.MutableRefObject<PortraitLayerDomRefs>;
  onCoreFallbackNeeded?: () => void;
}

const MOUTH_SHAPE_KEYS: MouthShapeKey[] = ['closed', 'small', 'medium', 'wide', 'smile'];

function getTransformOrigin(spec?: PortraitLayerSpec): string {
  if (!spec) return '50% 50%';
  return `${Math.round(spec.pivotX * 1000) / 10}% ${Math.round(spec.pivotY * 1000) / 10}%`;
}

export const PortraitLayerRenderer: React.FC<PortraitLayerRendererProps> = ({
  manifest,
  alt,
  domRefs,
  onCoreFallbackNeeded,
}) => {
  const [failedKeys, setFailedKeys] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setFailedKeys({});
  }, [manifest.characterId, manifest]);

  const markFailed = (key: string) => {
    setFailedKeys((prev) => {
      if (prev[key]) return prev;
      return { ...prev, [key]: true };
    });
    if (key === 'head' || key === 'body') {
      onCoreFallbackNeeded?.();
    }
  };

  const renderSingleLayer = (
    key: PortraitLayerKey,
    refAssign: (el: HTMLDivElement | null) => void,
    options: { extraClassName?: string; initialOpacity?: number } = {},
  ) => {
    const spec = manifest.layers[key];
    if (!spec || failedKeys[key]) return null;
    const baseOpacity = typeof options.initialOpacity === 'number' ? options.initialOpacity : spec.opacity ?? 1;

    return (
      <div
        key={key}
        ref={refAssign}
        data-portrait-layer={key}
        className={`pointer-events-none absolute inset-0 will-change-transform ${options.extraClassName || ''}`}
        style={{
          transformOrigin: getTransformOrigin(spec),
          opacity: baseOpacity,
        }}
      >
        <img
          src={spec.src}
          alt={key === 'head' ? alt : ''}
          aria-hidden={key !== 'head'}
          draggable={false}
          referrerPolicy="no-referrer"
          onError={() => markFailed(key)}
          className="w-full h-full object-contain object-top select-none"
        />
      </div>
    );
  };

  const hasClosedSprite = Boolean(manifest.layers.eyes_closed && !failedKeys.eyes_closed);
  const eyePositions = manifest.eyePositions;
  const mouthDefaultSrc = manifest.mouthShapes?.closed || manifest.layers.mouth?.src;
  const mouthPivotOrigin = getTransformOrigin(manifest.layers.mouth || manifest.layers.head);

  return (
    <div
      ref={(el) => {
        domRefs.current.bodyGroup = el;
      }}
      data-portrait-rig={manifest.characterId}
      className="pointer-events-none relative w-full h-full overflow-hidden will-change-transform"
      style={{ transformOrigin: '50% 92%' }}
    >
      {/* Back / Long Hair Layers (behind torso & head) */}
      {renderSingleLayer('back_hair', (el) => {
        domRefs.current.backHair = el;
      })}
      {renderSingleLayer('ponytail', (el) => {
        domRefs.current.ponytail = el;
      })}
      {renderSingleLayer('twintail_left', (el) => {
        domRefs.current.twintailLeft = el;
      })}
      {renderSingleLayer('twintail_right', (el) => {
        domRefs.current.twintailRight = el;
      })}
      {renderSingleLayer('hair_tips', (el) => {
        domRefs.current.hairTips = el;
      })}

      {/* Torso & Neck */}
      {renderSingleLayer('body', (el) => {
        domRefs.current.body = el;
      })}
      {renderSingleLayer('neck', (el) => {
        domRefs.current.neck = el;
      })}

      {/* Head Coordinate Hierarchy (Face + Eyes + Mouth + Front Hair move cohesively) */}
      <div
        ref={(el) => {
          domRefs.current.headGroup = el;
        }}
        data-portrait-layer-group="head"
        className="pointer-events-none absolute inset-0 will-change-transform"
        style={{ transformOrigin: getTransformOrigin(manifest.layers.head) }}
      >
        {renderSingleLayer('head', (el) => {
          domRefs.current.head = el;
        })}

        {/* Expression Blush Overlay anchored subtly over cheeks inside head rig */}
        <div
          ref={(el) => {
            domRefs.current.blushOverlay = el;
          }}
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-none"
          style={{
            opacity: 0,
            background:
              'radial-gradient(ellipse 14% 7% at 39% 50%, rgba(244,114,182,0.52), transparent 80%), radial-gradient(ellipse 14% 7% at 61% 50%, rgba(244,114,182,0.52), transparent 80%)',
          }}
        />

        {/* Open Eyes + Irises + Closed Eyelids */}
        {renderSingleLayer('eyes_open', (el) => {
          domRefs.current.eyesOpen = el;
        })}
        {renderSingleLayer('iris_left', (el) => {
          domRefs.current.irisLeft = el;
        })}
        {renderSingleLayer('iris_right', (el) => {
          domRefs.current.irisRight = el;
        })}
        {renderSingleLayer(
          'eyes_closed',
          (el) => {
            domRefs.current.eyesClosed = el;
          },
          { initialOpacity: 0 },
        )}

        {/* Fallback anchored eyelid overlays ONLY when manifest explicitly defines eyePositions and omits eyes_closed */}
        {!hasClosedSprite && eyePositions && (
          <>
            <div
              ref={(el) => {
                domRefs.current.eyelidLeftOverlay = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full"
              style={{
                left: `${(eyePositions.leftEye.x - eyePositions.leftEye.width * 0.55) * 100}%`,
                top: `${(eyePositions.leftEye.y - eyePositions.leftEye.height * 0.55) * 100}%`,
                width: `${eyePositions.leftEye.width * 110}%`,
                height: `${eyePositions.leftEye.height * 110}%`,
                background: eyePositions.eyelidColor || '#ffe8dc',
                borderBottom: '2px solid #1e293b',
                transformOrigin: '50% 0%',
                transform: 'scaleY(0)',
                opacity: 0,
              }}
            />
            <div
              ref={(el) => {
                domRefs.current.eyelidRightOverlay = el;
              }}
              aria-hidden="true"
              className="pointer-events-none absolute rounded-full"
              style={{
                left: `${(eyePositions.rightEye.x - eyePositions.rightEye.width * 0.55) * 100}%`,
                top: `${(eyePositions.rightEye.y - eyePositions.rightEye.height * 0.55) * 100}%`,
                width: `${eyePositions.rightEye.width * 110}%`,
                height: `${eyePositions.rightEye.height * 110}%`,
                background: eyePositions.eyelidColor || '#ffe8dc',
                borderBottom: '2px solid #1e293b',
                transformOrigin: '50% 0%',
                transform: 'scaleY(0)',
                opacity: 0,
              }}
            />
          </>
        )}

        {renderSingleLayer('eyebrows', (el) => {
          domRefs.current.eyebrows = el;
        })}

        {/* Mouth Layer & Pre-rendered Mouth Shapes for Zero-Flicker Lip Sync */}
        {(mouthDefaultSrc || manifest.mouthShapes) && (
          <div
            ref={(el) => {
              domRefs.current.mouthGroup = el;
            }}
            data-portrait-layer="mouth"
            className="pointer-events-none absolute inset-0 will-change-transform"
            style={{ transformOrigin: mouthPivotOrigin }}
          >
            {MOUTH_SHAPE_KEYS.map((shapeKey) => {
              const src =
                manifest.mouthShapes?.[shapeKey] ||
                (shapeKey === 'closed' ? mouthDefaultSrc : undefined);
              if (!src || failedKeys[`mouth_${shapeKey}`]) return null;
              return (
                <img
                  key={shapeKey}
                  ref={(el) => {
                    domRefs.current.mouthShapeEls[shapeKey] = el;
                  }}
                  src={src}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  referrerPolicy="no-referrer"
                  onError={() => markFailed(`mouth_${shapeKey}`)}
                  className="pointer-events-none absolute inset-0 w-full h-full object-contain object-top select-none"
                  style={{ opacity: shapeKey === 'closed' ? 1 : 0 }}
                />
              );
            })}
          </div>
        )}

        {/* Side Hair, Front Bangs & Hair Accessories */}
        {renderSingleLayer('left_hair', (el) => {
          domRefs.current.leftHair = el;
        })}
        {renderSingleLayer('right_hair', (el) => {
          domRefs.current.rightHair = el;
        })}
        {renderSingleLayer('front_hair', (el) => {
          domRefs.current.frontHair = el;
        })}
        {renderSingleLayer('accessories', (el) => {
          domRefs.current.accessories = el;
        })}
      </div>
    </div>
  );
};
