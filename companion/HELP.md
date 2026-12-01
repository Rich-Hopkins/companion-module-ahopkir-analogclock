# Analog Clock

Draws a live analog clock on a Stream Deck button.

## Setup

1. Open **Connections** in Companion and add **Analog Clock**.
2. No connection details are required — the instance starts immediately.
3. Go to the button grid and drag the **Analog Clock** preset from the **Clock**
   category onto a button.

## Configuration

| Field | Description |
| --- | --- |
| Background Color | Colour behind the clock face |
| Hour & Minute Hand Color | Shared colour for the hour and minute hands |
| Second Hand Color | Colour of the second hand |
| Tick Color | Colour of the twelve hour ticks |

Every colour field supports alpha, so you can let the button background show
through the clock face.

## Notes

- The clock redraws once per second.
- The face fills the button with a 2px margin.
- The image is rendered at 288×288 and supplied as `png64`, so it scales to the
  full button on larger surfaces such as the Stream Deck XL.
