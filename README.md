# Chess Game

A modern, interactive chess game built with HTML, CSS, and JavaScript featuring a beautiful dark theme and smooth animations.

## Features

- **Interactive Chess Board**: Click and drag pieces to make moves
- **Modern UI**: Dark theme with gradients and smooth animations
- **Chess Logic**: Powered by chess.js library for accurate game rules
- **Board Flipping**: Switch perspectives between white and black
- **FEN Loading**: Load custom board positions using FEN notation
- **Move History**: Track and review all moves made during the game
- **Piece Promotion**: Modal dialog for pawn promotion selection
- **Unicode Pieces**: Beautiful Unicode chess piece symbols (♟♜♞♝♛♚)

## Getting Started

### Prerequisites

No installation required! This is a client-side web application.

### Running the Game

1. Clone this repository:
   ```bash
   git clone https://github.com/yourusername/chess-game.git
   ```

2. Navigate to the project directory:
   ```bash
   cd chess-game
   ```

3. Open `index.html` in your web browser

## Project Structure

```
chess-game/
├── index.html          # Main HTML file with game layout
├── styles.css          # CSS styling with dark theme
├── app.js             # JavaScript game logic
├── vendor/            # Third-party libraries
│   ├── chess.min.js   # Chess.js library for game logic
│   └── chess.umd.min.js
└── README.md          # Project documentation
```

## Technologies Used

- **HTML5**: Structure and layout
- **CSS3**: Styling, animations, and responsive design
- **JavaScript**: Game logic and interactivity
- **Chess.js**: Chess game logic library

## How to Play

1. The game starts with the standard chess starting position
2. Click on a piece to select it, then click on a valid square to move
3. Alternatively, drag and drop pieces to move them
4. Use the "Flip Board" button to change perspective
5. Load custom positions using the FEN input field

## Contributing

Feel free to fork this project and submit pull requests for any improvements!

## License

This project is open source and available under the [MIT License](LICENSE).
