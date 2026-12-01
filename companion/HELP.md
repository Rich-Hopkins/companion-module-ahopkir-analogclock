# Analog Clock

Draws a live analog clock on a Stream Deck button.

## Setup

1. Open **Connections** in Companion and add **Analog Clock**.
2. No connection details are required — the instance starts immediately.
3. Go to the button grid and drag the **Analog Clock** preset from the **Clock**
   category onto a button.

## Configuration

These settings apply to the whole connection:

| Field | Description |
| --- | --- |
| Background Color | Color behind the clock face |
| Hour & Minute Hand Color | Shared color for the hour and minute hands |
| Second Hand Color | Color of the second hand |
| Tick Color | Color of the twelve hour ticks |

Every color field supports alpha, so you can let the button background show
through the clock face.

## Time Zone

The time zone is set **per button**, not per connection. Edit the button, open
the **Analog Clock** feedback, and pick a zone from the **Time Zone** dropdown.

This means one connection can drive several buttons showing different zones at
once — for example local time on one key and a remote office on another. The
dropdown lists every IANA zone plus UTC, and defaults to your computer's zone.
You can also type a zone name if it is not in the list.

## Notes

- The clock redraws once per second.
- The face fills the button with a 2px margin.
- The image is rendered at 288×288 and supplied as `png64`, so it scales to the
  full button on larger surfaces such as the Stream Deck XL.
