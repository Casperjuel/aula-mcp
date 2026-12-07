# VHS tape — an agent (built on Hermes) using aula-mcp to answer "what do the
# kids need tomorrow?", then writing to its own family calendar and kitchen
# screen. aula-mcp itself only reads Aula; the calendar/screen are the agent's.
# Synthetic children and content (see fixtures/agent-session.sh).
#
#   vhs docs/demos/agent.tape

Output docs/demos/agent.gif

Set Shell bash
Set FontSize 18
Set LineHeight 1.4
Set Width 1000
Set Height 820
Set Theme "Catppuccin Mocha"
Set TypingSpeed 28ms
Set Padding 28
Set BorderRadius 10
Set WindowBar Colorful
Set CursorBlink false

Hide
Type "export PS1=''; clear; docs/demos/fixtures/agent-session.sh"
Enter
Sleep 600ms
Show
Sleep 300ms
Type "hvad skal børnene huske i morgen?"
Sleep 250ms
Enter
Sleep 6500ms
