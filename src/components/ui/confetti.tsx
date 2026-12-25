const COLORS = ["#ff8a5c", "#9f8cff", "#ffc95c", "#5fd4c0", "#f895c4", "#7cc4ff"];

// Fixed pseudo-random positions, so server and browser render the same pieces.
export function Confetti() {
    return (
        <div className="confetti" aria-hidden="true">
            {Array.from({ length: 70 }, (_, index) => (
                <i
                    key={index}
                    style={{
                        left: `${(index * 37) % 100}%`,
                        background: COLORS[index % COLORS.length],
                        animationDelay: `${((index * 53) % 40) / 10}s`,
                        animationDuration: `${3 + ((index * 29) % 25) / 10}s`,
                    }}
                />
            ))}
        </div>
    );
}
