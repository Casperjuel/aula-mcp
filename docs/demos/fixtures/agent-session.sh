#!/bin/bash
# Fixture for docs/demos/agent.tape: an agent (built on Hermes) answering a
# parent's question with aula-mcp, then writing reminders to its own family
# calendar and kitchen screen. Synthetic children and content; no real data.
B=$'\e[34m'; D=$'\e[90m'; W=$'\e[1m'; R=$'\e[0m'
printf '%s\n\n' "${D}hermes · aula-mcp${R}"
read -r -p "${B}❯${R} " _
printf '\n'; sleep 0.2
printf '%s\n' "${B}●${R} ${D}Læser Aula: calendar.events, ugeplan,${R}"
printf '%s\n\n' "  ${D}messages.list_threads${R}"; sleep 0.6
printf '%s\n\n' "${B}●${R} I morgen, tirsdag:"; sleep 0.2
printf '%s\n' "  ${W}Maja${R} ${D}(4D)${R}"; sleep 0.1
printf '%s\n' "    Idræt 9–11, husk skiftetøj"; sleep 0.1
printf '%s\n\n' "    Dansk: læs kapitel 7 i \"Mio min Mio\""; sleep 0.2
printf '%s\n' "  ${W}Emil${R} ${D}(børnehave)${R}"; sleep 0.1
printf '%s\n' "    Tur i skoven, madpakke og regntøj"; sleep 0.1
printf '%s\n\n' "    Seddel om forældremøde skal afleveres"; sleep 0.45
printf '%s\n' "${B}●${R} ${D}Familiekalender: 4 påmindelser tilføjet${R}"; sleep 0.25
printf '%s\n\n' "${B}●${R} ${D}Køkkenskærm: opdateret${R}"; sleep 0.25
printf '%s\n' "${B}●${R} Jeg har lagt det i familiekalenderen"
printf '%s\n\n' "  og på køkkenskærmen."
printf '%s' "${B}❯${R} "
sleep 30
