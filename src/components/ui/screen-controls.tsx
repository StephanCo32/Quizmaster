"use client";

// For the shared screen: sound needs a click first, and a TV browser looks better without its bars.
export function ScreenControls({
    sound,
    labels,
}: {
    sound: { enabled: boolean; toggle: () => void };
    labels: { soundOn: string; soundOff: string; fullscreen: string };
}) {
    function fullscreen() {
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.().catch(() => undefined);
    }

    return (
        <span className="screen-controls">
            <button type="button" aria-pressed={sound.enabled} onClick={sound.toggle}>
                {sound.enabled ? labels.soundOn : labels.soundOff}
            </button>
            <button type="button" onClick={fullscreen}>
                {labels.fullscreen}
            </button>
        </span>
    );
}
