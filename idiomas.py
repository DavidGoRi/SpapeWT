"""Textos de la web en francés, alemán y portugués (docs/i18n-fr.js, i18n-de.js, i18n-pt.js).

Parte de los textos en inglés de docs/i18n.js y docs/guia.js y los traduce con el traductor gratuito de
traductor.py (el mismo que traduce las noticias). Es traducción automática: los términos del juego
(BR, RP, SL, lineup, Golden Eagles...) y las variables ({n}, {t}...) se protegen para que no cambien, y un
texto que pierde una variable o una etiqueta se queda en inglés.

* Caché en traducciones_ui.json: solo se piden los textos nuevos o cambiados.
* Necesita node para leer los módulos de la web.
* Hay que ejecutarlo a mano cuando cambian los textos (no va en GitHub Actions):

  python idiomas.py            (todos)
  python idiomas.py fr         (solo uno)
"""
import html
import json
import os
import re
import subprocess
import sys
import tempfile
import time

import traductor

RAIZ = os.path.dirname(os.path.abspath(__file__))
DOCS = os.path.join(RAIZ, "docs")
CACHE = os.path.join(RAIZ, "traducciones_ui.json")
IDIOMAS = {"fr": "Français", "de": "Deutsch", "pt": "Português"}
DESTINO = {"fr": "fr", "de": "de", "pt": "pt"}  # pt = portugués de Brasil en Google
# Palabras que no se traducen (del juego, nombres propios, teclas)
FIJAS = ["War Thunder", "SpapeWT", "Gaijin Entertainment", "Gaijin", "Ko-fi", "Golden Eagles", "Google Calendar", "GitHub",
         "Discord", "WhatsApp", "Telegram", "YouTube", "Steam", "Outlook", "iPhone", "Android", "RSS", "Ctrl + K", "Ctrl+K", "Ctrl K",
         "lineups", "lineup", "Lineups", "Lineup", "Premium", "datamine", "trade.gaijin.net", "warthunder.com", "wiki.warthunder.com",
         "APFSDS", "APDS", "APHE", "HEAT-FS", "HEATFS", "HEAT", "HESH", "ATGM", "SPAA", "SRP", "GJN", "BR", "RP", "SL", "GE", "AB", "RB", "SB",
         "Leopard", "Hellfire", "Sidewinder", "Tiger", "uptier", "downtier", ".wrpl", "Esc", "Tab"]
PATRON = re.compile(r"(\{[a-z0-9_]+\}|(?<![\w-])(?:" + "|".join(re.escape(x) for x in sorted(FIJAS, key=len, reverse=True)) + r")(?![\w-]))")
# Jerga del juego que el traductor no entiende: se aclara en el inglés antes de traducir («pen» -> «penetrate»)
JERGA = [(r"\bpen\b", "penetrate"), (r"\bpens\b", "penetrates"), (r"\b[Pp]remiums\b", "premium vehicles")]
# Arreglos después de traducir (lo que el traductor cambia mal)
GLOSARIO = {
    "fr": [(r"\bsl\b", "SL"), (r"\b([lLdDjJnNsScCmMtT]|[Qq]u)['’]\s+", r"\1'"), (r"\bmagasin(s?)\b", r"boutique\1"), (r"\barmure(s?)\b", r"blindage\1"),(r"\brediffusions?\b", lambda m: "replays" if m.group(0).endswith("s") else "replay"), (r"\bR[ée]servoirs?\b", "Char")],
    "de": [(r"\bsl\b", "SL"), (r"„\s+", "„"), (r"\s+“", "“"), (r"\bim Laden\b", "im Shop"), (r"\bRüstung\b", "Panzerung"), (r"\bSchlachten\b", "Gefechte"), (r"\bSchlacht\b", "Gefecht"),(r"\bWiederholung(en)?\b", lambda m: "Replays" if m.group(1) else "Replay")],
    "pt": [(r"\bsl\b", "SL"), (r"“\s+", "“"), (r"\s+”", "”"), (r"\barmadura(s?)\b", r"blindagem\1"),(r"\brepeti[çc](ão|ões)\b", lambda m: "replays" if m.group(1) == "ões" else "replay")],
}
# Vocabulario escrito a mano (sustituye a la traducción automática cuando el texto en inglés es exactamente este)
_V = {
    "Light tank": ("Char léger", "Leichter Panzer", "Tanque leve"), "Medium tank": ("Char moyen", "Mittlerer Panzer", "Tanque médio"),
    "Heavy tank": ("Char lourd", "Schwerer Panzer", "Tanque pesado"), "Tank destroyer": ("Chasseur de chars", "Jagdpanzer", "Caça-tanques"),
    "SPAA": ("DCA", "Flakpanzer", "Antiaéreo"), "Missile carrier": ("Lance-missiles", "Raketenträger", "Lança-mísseis"),
    "Jet fighter": ("Chasseur à réaction", "Düsenjäger", "Caça a jato"), "Interceptor": ("Intercepteur", "Abfangjäger", "Interceptador"),
    "Heavy fighter": ("Chasseur lourd", "Schwerer Jäger", "Caça pesado"), "Fighter": ("Chasseur", "Jäger", "Caça"),
    "Strike aircraft": ("Avion d'attaque", "Erdkampfflugzeug", "Avião de ataque"), "Attacker": ("Avion d'assaut", "Schlachtflugzeug", "Avião de assalto"),
    "Strike UCAV": ("Drone d'attaque", "Kampfdrohne", "Drone de ataque"), "Jet bomber": ("Bombardier à réaction", "Düsenbomber", "Bombardeiro a jato"),
    "Heavy bomber": ("Bombardier lourd", "Schwerer Bomber", "Bombardeiro pesado"), "Frontline bomber": ("Bombardier moyen", "Frontbomber", "Bombardeiro médio"),
    "Light bomber": ("Bombardier léger", "Leichter Bomber", "Bombardeiro leve"), "Dive bomber": ("Bombardier en piqué", "Sturzkampfbomber", "Bombardeiro de mergulho"),
    "Torpedo bomber": ("Bombardier-torpilleur", "Torpedobomber", "Torpedeiro"), "Bomber": ("Bombardier", "Bomber", "Bombardeiro"),
    "Floatplane": ("Hydravion", "Wasserflugzeug", "Hidroavião"), "Attack helicopter": ("Hélicoptère d'attaque", "Kampfhubschrauber", "Helicóptero de ataque"),
    "Utility helicopter": ("Hélicoptère utilitaire", "Mehrzweckhubschrauber", "Helicóptero utilitário"), "Battleship": ("Cuirassé", "Schlachtschiff", "Encouraçado"),
    "Battlecruiser": ("Croiseur de bataille", "Schlachtkreuzer", "Cruzador de batalha"), "Heavy cruiser": ("Croiseur lourd", "Schwerer Kreuzer", "Cruzador pesado"),
    "Light cruiser": ("Croiseur léger", "Leichter Kreuzer", "Cruzador leve"), "Destroyer": ("Destroyer", "Zerstörer", "Contratorpedeiro"),
    "Frigate": ("Frégate", "Fregatte", "Fragata"), "Submarine": ("Sous-marin", "U-Boot", "Submarino"), "Sub-chaser": ("Chasseur de sous-marins", "U-Jäger", "Caça-submarinos"),
    "Motor torpedo boat": ("Vedette lance-torpilles", "Schnellboot", "Lancha torpedeira"), "Motor torpedo gunboat": ("Canonnière lance-torpilles", "Torpedo-Kanonenboot", "Canhoneira torpedeira"),
    "Heavy gunboat": ("Canonnière lourde", "Schweres Kanonenboot", "Canhoneira pesada"), "Armoured boat": ("Vedette blindée", "Panzerboot", "Lancha blindada"),
    "Gunboat": ("Canonnière", "Kanonenboot", "Canhoneira"), "Heavy boat": ("Vedette lourde", "Schweres Boot", "Lancha pesada"),
    "Minelayer": ("Mouilleur de mines", "Minenleger", "Lança-minas"), "Barge": ("Barge", "Prahm", "Barcaça"), "AA ferry": ("Barge antiaérienne", "Flakfähre", "Barcaça antiaérea"),
    "Boat": ("Vedette", "Boot", "Lancha"), "Other": ("Autre", "Andere", "Outro"), "Scout": ("Éclaireur", "Aufklärer", "Batedor"),
    "Carrier capable": ("Embarqué", "Trägertauglich", "Embarcado"), "Nuclear bomb": ("Bombe nucléaire", "Atombombe", "Bomba nuclear"),
    "Repairs allies": ("Répare les alliés", "Repariert Verbündete", "Repara aliados"),
    "Main": ("Principal", "Hauptfahrzeug", "Principal"), "Support": ("Soutien", "Unterstützung", "Suporte"), "Aircraft": ("Avion", "Flugzeug", "Avião"),
    "Helicopter": ("Hélicoptère", "Hubschrauber", "Helicóptero"), "Strike": ("Attaque", "Erdkampf", "Ataque"), "Helicopters": ("Hélicoptères", "Hubschrauber", "Helicópteros"),
    "Ground · Realistic": ("Terre · Réaliste", "Boden · Realistisch", "Terrestre · Realista"), "Ground · Arcade": ("Terre · Arcade", "Boden · Arcade", "Terrestre · Arcade"),
    "Ground · Simulator": ("Terre · Simulation", "Boden · Simulator", "Terrestre · Simulador"), "Air · Realistic": ("Air · Réaliste", "Luft · Realistisch", "Aéreo · Realista"),
    "Air · Arcade": ("Air · Arcade", "Luft · Arcade", "Aéreo · Arcade"), "Air · Simulator": ("Air · Simulation", "Luft · Simulator", "Aéreo · Simulador"),
    "Naval · Bluewater": ("Naval · Haute mer", "Marine · Hochsee", "Naval · Alto-mar"), "Naval · Coastal": ("Naval · Côtière", "Marine · Küste", "Naval · Costeira"),
    "USA": ("États-Unis", "USA", "EUA"), "Germany": ("Allemagne", "Deutschland", "Alemanha"), "USSR": ("URSS", "UdSSR", "URSS"),
    "Great Britain": ("Grande-Bretagne", "Großbritannien", "Grã-Bretanha"), "Japan": ("Japon", "Japan", "Japão"), "China": ("Chine", "China", "China"),
    "Italy": ("Italie", "Italien", "Itália"), "France": ("France", "Frankreich", "França"), "Sweden": ("Suède", "Schweden", "Suécia"), "Israel": ("Israël", "Israel", "Israel"),
    "Development": ("Développement", "Entwicklung", "Desenvolvimento"), "Event": ("Événement", "Event", "Evento"), "Shop": ("Boutique", "Shop", "Loja"),
    "Market": ("Marché", "Markt", "Mercado"), "Changelog": ("Notes de mise à jour", "Changelog", "Notas de atualização"), "Update": ("Mise à jour", "Update", "Atualização"),
    "Special": ("Spécial", "Spezial", "Especial"), "Video": ("Vidéo", "Video", "Vídeo"), "Technical": ("Technique", "Technik", "Técnico"),
    "Community": ("Communauté", "Community", "Comunidade"), "Decals": ("Décalcomanies", "Abziehbilder", "Decalques"), "News": ("Actualités", "News", "Notícias"),
    "Vehicles": ("Véhicules", "Fahrzeuge", "Veículos"), "Simulator": ("Simulateur", "Simulator", "Simulador"), "Armament": ("Armement", "Bewaffnung", "Armamento"),
    "What's new": ("Nouveautés", "Neuigkeiten", "Novidades"), "Tools": ("Outils", "Werkzeuge", "Ferramentas"), "Maps": ("Cartes", "Karten", "Mapas"),
    "My stuff": ("Mes trucs", "Meins", "Meu espaço"), "Lineups & maps": ("Lineups et cartes", "Lineups & Karten", "Lineups e mapas"), "Store": ("Boutique", "Shop", "Loja"),
    "Turn time": ("Temps de virage", "Wendezeit", "Tempo de curva"), "Research": ("Recherche", "Forschung", "Pesquisa"),
    "Rank": ("Rang", "Rang", "Rank"), "Market and store": ("Marché et boutique", "Markt und Shop", "Mercado e loja"),
    "Notify me": ("Me prévenir", "Benachrichtigen", "Avise-me"), "Tech tree view": ("Vue arbre technologique", "Forschungsbaum", "Árvore tecnológica"),
    "Repair AB / RB / SB": ("Réparation AB / RB / SB", "Reparatur AB / RB / SB", "Reparo AB / RB / SB"), "Modifications": ("Modifications", "Modifikationen", "Modificações"),
    "Mark all as seen": ("Tout marquer comme vu", "Alle als gesehen markieren", "Marcar tudo como visto"),
    "Upcoming vehicles": ("Véhicules à venir", "Kommende Fahrzeuge", "Próximos veículos"), "Crew": ("Équipage", "Besatzung", "Tripulação"),
    "Top tier": ("Haut de tableau", "Oben in der Liste", "Topo da lista"), "Bottom tier (+1.0)": ("Bas de tableau (+1.0)", "Unten in der Liste (+1.0)", "Fundo da lista (+1.0)"),
}
# Más correcciones a mano, después de revisar las etiquetas cortas (francés, alemán, portugués)
_V.update({
    "Clear": ("Effacer", "Leeren", "Limpar"), "Type": ("Type", "Typ", "Tipo"), "Rank {r}": ("Rang {r}", "Rang {r}", "Rank {r}"),
    "With removed": ("Avec les retirés", "Mit entfernten", "Com removidos"), "BR descending": ("BR décroissant", "BR absteigend", "BR descendente"),
    "Sort": ("Trier", "Sortieren", "Ordenar"), "View": ("Voir", "Ansicht", "Ver"), "Search": ("Rechercher", "Suchen", "Pesquisar"),
    "Open on warthunder.com": ("Ouvrir sur warthunder.com", "Auf warthunder.com öffnen", "Abrir em warthunder.com"),
    "Ground": ("Terre", "Boden", "Terrestre"), "Bluewater fleet": ("Flotte de haute mer", "Hochseeflotte", "Frota de alto-mar"),
    "bluewater ships": ("navires de haute mer", "Hochseeschiffe", "navios de alto-mar"), "Event / market": ("Événement / marché", "Event / Markt", "Evento / mercado"),
    "Event / premium": ("Événement / premium", "Event / Premium", "Evento / premium"), "Events": ("Événements", "Events", "Eventos"),
    "Events & shop": ("Événements et boutique", "Events & Shop", "Eventos e loja"), "Events and offers": ("Événements et offres", "Events und Angebote", "Eventos e ofertas"),
    "in an event": ("dans un événement", "in einem Event", "em um evento"), "event ends": ("l'événement se termine", "Event endet", "o evento termina"),
    "Lineup generator": ("Générateur de lineups", "Lineup-Generator", "Gerador de lineups"), "Generate a lineup": ("Générer une lineup", "Lineup erstellen", "Gerar uma lineup"),
    "Generate a similar one": ("En générer une similaire", "Ähnliche erstellen", "Gerar uma parecida"), "Top BR": ("BR maximum", "Höchster BR", "BR máximo"),
    "Options": ("Options", "Optionen", "Opções"), "Went up (was {b})": ("En hausse (était {b})", "Gestiegen (war {b})", "Subiu (era {b})"),
    "Went down (was {b})": ("En baisse (était {b})", "Gesunken (war {b})", "Desceu (era {b})"), "Loadout BR": ("BR selon l'armement", "BR je Bewaffnung", "BR por armamento"),
    "to": ("à", "bis", "a"), "Any": ("Tous", "Alle", "Qualquer"), "Mounted weapons": ("Armes montées", "Montierte Waffen", "Armas montadas"),
    "drop tank": ("réservoir largable", "Abwurftank", "tanque descartável"), "Drop tanks": ("Réservoirs largables", "Abwurftanks", "Tanques descartáveis"),
    "Ammo belts ({n})": ("Bandes de munitions ({n})", "Munitionsgurte ({n})", "Fitas de munição ({n})"), "Belt": ("Bande", "Gurt", "Fita"),
    "Shell": ("Obus", "Granate", "Projétil"), "Cannon shells": ("Obus de canon", "Kanonengranaten", "Projéteis de canhão"),
    "Loadout weapons ({n})": ("Armes d'emport ({n})", "Zuladungswaffen ({n})", "Armas de carga ({n})"), "Ground · SB": ("Terre · SB", "Boden · SB", "Terrestre · SB"),
    "Air · SB (EC)": ("Air · SB (EC)", "Luft · SB (EC)", "Aéreo · SB (EC)"), "changes in": ("change dans", "wechselt in", "muda em"),
    "Current brackets": ("Tranches actuelles", "Aktuelle Brackets", "Faixas atuais"), "Bracket": ("Tranche", "Bracket", "Faixa"),
    "Search this bracket…": ("Rechercher dans cette tranche…", "In diesem Bracket suchen…", "Pesquisar nesta faixa…"), "Tanks": ("Chars", "Panzer", "Tanques"),
    "Rockets": ("Roquettes", "Raketen", "Foguetes"), "Gun pods": ("Nacelles de canon", "Waffenbehälter", "Casulos de armas"),
    "RP left": ("RP restants", "Verbleibende RP", "RP restantes"), "BR history": ("Historique du BR", "BR-Verlauf", "Histórico de BR"),
    "Notifications on": ("Notifications activées", "Benachrichtigungen an", "Notificações ativadas"), "Patch notes": ("Notes de mise à jour", "Patchnotes", "Notas de atualização"),
    "Leaving soon": ("Bientôt retirés", "Bald weg", "Saindo em breve"), "Coming soon": ("À venir", "Bald verfügbar", "Em breve"),
    "Full table": ("Tableau complet", "Vollständige Tabelle", "Tabela completa"), "Already applied": ("Déjà appliqué", "Bereits angewendet", "Já aplicado"),
    "Other balance changes": ("Autres changements d'équilibrage", "Weitere Balanceänderungen", "Outras mudanças de balanceamento"),
    "Planned BR change": ("Changement de BR prévu", "Geplante BR-Änderung", "Mudança de BR planejada"), "Ground RB": ("RB terrestre", "Boden RB", "RB terrestre"),
    "Search a tank…": ("Rechercher un char…", "Panzer suchen…", "Pesquisar um tanque…"), "No armour data": ("Aucune donnée de blindage", "Keine Panzerungsdaten", "Sem dados de blindagem"),
    "Penetrates": ("Pénètre", "Durchschlägt", "Penetra"), "No penetration": ("Ne pénètre pas", "Kein Durchschlag", "Não penetra"),
    "Borderline": ("Limite", "Grenzwertig", "No limite"), "Rear": ("Arrière", "Heck", "Traseira"), "Base SL per battle": ("SL de base par bataille", "Basis-SL pro Gefecht", "SL base por batalha"),
    "Balance per battle": ("Solde par bataille", "Bilanz pro Gefecht", "Saldo por batalha"), "Rank at its BR": ("Classement à son BR", "Platz bei seinem BR", "Posição no seu BR"),
    "Share": ("Partager", "Teilen", "Compartilhar"), "last check {t}": ("dernière vérification {t}", "letzte Prüfung {t}", "última verificação {t}"),
    "Offer history": ("Historique des offres", "Angebotsverlauf", "Histórico de ofertas"), "Returns": ("Revient", "Kehrt zurück", "Volta"),
    "Ceiling": ("Plafond", "Gipfelhöhe", "Teto"), "Displacement": ("Déplacement", "Verdrängung", "Deslocamento"),
    "Reverse speed": ("Vitesse arrière", "Rückwärtsgeschwindigkeit", "Velocidade de ré"), "RP farming": ("Farm de RP", "RP farmen", "Farm de RP"),
    "Quick match": ("Partie rapide", "Schnelle Partie", "Partida rápida"), "Open planner": ("Ouvrir le planificateur", "Planer öffnen", "Abrir planejador"),
    "Search map": ("Rechercher une carte", "Karte suchen", "Pesquisar mapa"), "Ending this week": ("Se termine cette semaine", "Endet diese Woche", "Termina esta semana"),
    "BR changes": ("Changements de BR", "BR-Änderungen", "Mudanças de BR"), "New vehicles": ("Nouveaux véhicules", "Neue Fahrzeuge", "Novos veículos"),
    "little armour": ("peu de blindage", "wenig Panzerung", "pouca blindagem"), "good front armour": ("bon blindage avant", "gute Frontpanzerung", "boa blindagem frontal"),
    "Front armour": ("Blindage avant", "Frontpanzerung", "Blindagem frontal"), "Best front armour": ("Meilleur blindage avant", "Beste Frontpanzerung", "Melhor blindagem frontal"),
    "Hull armour": ("Blindage de caisse", "Wannenpanzerung", "Blindagem do casco"), "Turret armour": ("Blindage de tourelle", "Turmpanzerung", "Blindagem da torre"),
    "Against average armour": ("Contre un blindage moyen", "Gegen durchschnittliche Panzerung", "Contra blindagem média"),
    "slow in reverse": ("lent en marche arrière", "langsam im Rückwärtsgang", "lento na ré"), "good gun depression": ("bonne dépression du canon", "gute Rohrsenkung", "boa depressão do canhão"),
    "poor gun depression": ("faible dépression du canon", "schlechte Rohrsenkung", "pouca depressão do canhão"), "Gun depression": ("Dépression du canon", "Rohrsenkung", "Depressão do canhão"),
    "Depression / elevation": ("Dépression / élévation", "Senkung / Erhöhung", "Depressão / elevação"), "slow roll": ("roulis lent", "langsames Rollen", "rolagem lenta"),
    "Reload": ("Rechargement", "Nachladen", "Recarga"), "Turret traverse": ("Rotation de tourelle", "Turmdrehung", "Giro da torre"), "Drop": ("Chute", "Abfall", "Queda"),
    "Mils": ("Mils", "Mils", "Mils"), "tank destroyers": ("chasseurs de chars", "Jagdpanzer", "caça-tanques"), "SPAAs": ("DCA", "Flakpanzer", "antiaéreos"),
    "fighters": ("chasseurs", "Jäger", "caças"), "Team 1": ("Équipe 1", "Team 1", "Equipe 1"), "Team 2": ("Équipe 2", "Team 2", "Equipe 2"),
    "Medium": ("Moyen", "Mittel", "Médio"), "Very long": ("Très longue", "Sehr lang", "Muito longa"), "Notify me daily": ("Me prévenir chaque jour", "Täglich benachrichtigen", "Avise-me diariamente"),
    "Compare lineups": ("Comparer des lineups", "Lineups vergleichen", "Comparar lineups"), "Researched": ("Recherché", "Erforscht", "Pesquisado"),
    "By rank": ("Par rang", "Nach Rang", "Por rank"), "rank {r} needs {n}": ("le rang {r} demande {n}", "Rang {r} braucht {n}", "o rank {r} precisa de {n}"),
    "To unlock the ranks": ("Pour débloquer les rangs", "Um die Ränge freizuschalten", "Para desbloquear os ranks"), "to unlock rank {r}": ("pour débloquer le rang {r}", "um Rang {r} freizuschalten", "para desbloquear o rank {r}"),
    "Notes": ("Notes", "Notizen", "Notas"), "Export": ("Exporter", "Exportieren", "Exportar"), "Import": ("Importer", "Importieren", "Importar"),
    "Use code": ("Utiliser un code", "Code verwenden", "Usar código"), "Power-to-weight": ("Rapport poids/puissance", "Leistungsgewicht", "Potência/peso"),
    "Type it": ("Écrire", "Eintippen", "Digitar"), "Watch price": ("Surveiller le prix", "Preis beobachten", "Acompanhar preço"),
    "Watching the price": ("Prix surveillé", "Preis wird beobachtet", "Preço acompanhado"), "Prices you watch ({n})": ("Prix surveillés ({n})", "Beobachtete Preise ({n})", "Preços acompanhados ({n})"),
    "Market or store? ({n})": ("Marché ou boutique ? ({n})", "Markt oder Shop? ({n})", "Mercado ou loja? ({n})"), "cheaper in the store": ("moins cher en boutique", "günstiger im Shop", "mais barato na loja"),
    "in the store": ("en boutique", "im Shop", "na loja"), "New in the store": ("Nouveau en boutique", "Neu im Shop", "Novo na loja"),
    "In the store since {f}": ("En boutique depuis {f}", "Im Shop seit {f}", "Na loja desde {f}"), "See in the store": ("Voir en boutique", "Im Shop ansehen", "Ver na loja"),
    "store": ("boutique", "Shop", "loja"), "Typing": ("Écrire", "Tippen", "Digitar"), "Free play": ("Partie libre", "Freies Spiel", "Jogo livre"),
    "Day streak": ("Jours d'affilée", "Tage in Folge", "Dias seguidos"), "Streak": ("Série", "Serie", "Sequência"), "Best streak": ("Meilleure série", "Beste Serie", "Melhor sequência"),
    "Record": ("Record", "Rekord", "Recorde"), "Kills": ("Éliminations", "Abschüsse", "Abates"), "Deaths": ("Morts", "Tode", "Mortes"), "Assists": ("Assistances", "Assists", "Assistências"),
    "Battles": ("Batailles", "Gefechte", "Batalhas"), "battles": ("batailles", "Gefechte", "batalhas"), "In 10 battles": ("En 10 batailles", "In 10 Gefechten", "Em 10 batalhas"),
    "Win {n} battles.": ("Gagnez {n} batailles.", "Gewinne {n} Gefechte.", "Vença {n} batalhas."), "Play {n} battles.": ("Jouez {n} batailles.", "Spiele {n} Gefechte.", "Jogue {n} batalhas."),
    "Approx. battles": ("Batailles (env.)", "Gefechte (ca.)", "Batalhas (aprox.)"), "Score/battle": ("Score/bataille", "Punkte/Gefecht", "Pontuação/batalha"),
    "Score of each battle": ("Score de chaque bataille", "Punkte jedes Gefechts", "Pontuação de cada batalha"), "Your best battles": ("Vos meilleures batailles", "Deine besten Gefechte", "Suas melhores batalhas"),
    "By vehicle": ("Par véhicule", "Nach Fahrzeug", "Por veículo"), "Most played": ("Les plus joués", "Am meisten gespielt", "Mais jogados"),
    "Uptiers and downtiers": ("Uptiers et downtiers", "Uptiers und Downtiers", "Uptiers e downtiers"), "Your position": ("Votre position", "Deine Position", "Sua posição"),
    "top": ("en haut", "oben", "topo"), "squad": ("escouade", "Trupp", "esquadrão"), "score {n}": ("score {n}", "Punkte {n}", "pontuação {n}"),
    "Basic": ("Basique", "Basis", "Básico"), "Gun reload": ("Rechargement du canon", "Nachladen der Kanone", "Recarga do canhão"),
    "Rounds per minute": ("Coups par minute", "Schuss pro Minute", "Tiros por minuto"), "Gear shift": ("Changement de vitesse", "Gangwechsel", "Troca de marcha"),
    "Repair upgraded (RB)": ("Réparation améliorée (RB)", "Reparatur verbessert (RB)", "Reparo melhorado (RB)"), "Weapon loadouts": ("Emports d'armes", "Waffenbeladungen", "Cargas de armas"),
    "Empty the garage": ("Vider le garage", "Garage leeren", "Esvaziar a garagem"), "I own it": ("Je l'ai", "Ich habe es", "Eu tenho"),
    "Search medal": ("Rechercher une médaille", "Medaille suchen", "Pesquisar medalha"), "No medals match.": ("Aucune médaille ne correspond.", "Keine Medaille passt.", "Nenhuma medalha corresponde."),
    "Guess": ("Devine", "Errate", "Adivinhe"), "Open card": ("Ouvrir la fiche", "Karte öffnen", "Abrir ficha"), "View card": ("Voir la fiche", "Karte ansehen", "Ver ficha"),
    "Vehicle card": ("Fiche du véhicule", "Fahrzeugkarte", "Ficha do veículo"), "just now": ("à l'instant", "soeben", "agora mesmo"), "pts": ("pts", "Pkt.", "pts"),
    "Pre-order": ("Précommande", "Vorbestellung", "Pré-venda"), "On pre-order": ("En précommande", "Vorbestellbar", "Em pré-venda"), "Best seller": ("Meilleure vente", "Bestseller", "Mais vendido"),
    "The menu": ("Le menu", "Das Menü", "O menu"), "My stuff › My garage": ("Mes trucs › Mon garage", "Meins › Meine Garage", "Meu espaço › Minha garagem"),
    "My stuff › Stats": ("Mes trucs › Statistiques", "Meins › Statistiken", "Meu espaço › Estatísticas"), "My stuff › Medals and Guess": ("Mes trucs › Médailles et Devine", "Meins › Medaillen und Errate", "Meu espaço › Medalhas e Adivinhe"),
    "Events": ("Événements", "Events", "Eventos"), "Camouflages": ("Camouflages", "Tarnungen", "Camuflagens"), "Rank": ("Rang", "Rang", "Rank"), "Mode": ("Mode", "Modus", "Modo"),
    "Use": ("Utiliser", "Übernehmen", "Usar"), "Calculate": ("Calculer", "Berechnen", "Calcular"), "Points required": ("Points requis", "Benötigte Punkte", "Pontos necessários"),
    "Points you have": ("Vos points", "Deine Punkte", "Seus pontos"), "Daily limit": ("Limite par jour", "Tageslimit", "Limite diário"), "no limit": ("sans limite", "ohne Limit", "sem limite"),
    "Battles left": ("Batailles restantes", "Verbleibende Gefechte", "Batalhas restantes"), "Battles per day": ("Batailles par jour", "Gefechte pro Tag", "Batalhas por dia"),
    "Points per battle": ("Points par bataille", "Punkte pro Gefecht", "Pontos por batalha"), "{n} battles": ("{n} batailles", "{n} Gefechte", "{n} batalhas"),
    "Minutes per battle": ("Minutes par bataille", "Minuten pro Gefecht", "Minutos por batalha"), "Multiplier by mode": ("Multiplicateur par mode", "Multiplikator je Modus", "Multiplicador por modo"),
    "Multiplier by rank": ("Multiplicateur par rang", "Multiplikator je Rang", "Multiplicador por rank"), "Only mine": ("Seulement les miens", "Nur meine", "Só os meus"),
    "All vehicles": ("Tous les véhicules", "Alle Fahrzeuge", "Todos os veículos"), "My vehicles": ("Mes véhicules", "Meine Fahrzeuge", "Meus veículos"),
    "By playing": ("En jouant", "Durch Spielen", "Jogando"), "Other": ("Autres", "Andere", "Outros"), "Market": ("Marché", "Markt", "Mercado"), "Glossary": ("Glossaire", "Glossar", "Glossário"),
    "Gaps in your garage": ("Trous dans votre garage", "Lücken in deiner Garage", "Lacunas na sua garagem"), "Nations by BR map": ("Carte des nations par BR", "Nationen nach BR", "Mapa de nações por BR"),
    "Spalling": ("Éclats (spalling)", "Splitter (Spalling)", "Estilhaços (spalling)"), "Energy": ("Énergie", "Energie", "Energia"),
    "Uptier and downtier": ("Uptier et downtier", "Uptier und Downtier", "Uptier e downtier"),
    "The fastest is {m} at rank {r}: {h} in total, instead of {a}.": ("Le plus rapide : {m} au rang {r}, {h} au total au lieu de {a}.", "Am schnellsten: {m} auf Rang {r}, insgesamt {h} statt {a}.", "O mais rápido é {m} no rank {r}: {h} no total, em vez de {a}."),
    "The preset numbers are only an example (simulator gives more than realistic and realistic more than arcade; higher ranks more than lower ones). Copy the ones from the event article: Gaijin changes them for every event.": (
        "Les valeurs proposées ne sont qu'un exemple (le simulateur rapporte plus que le réaliste, le réaliste plus que l'arcade, et les rangs élevés plus que les bas). Recopiez celles de l'article de l'événement : Gaijin les change à chaque fois.",
        "Die voreingestellten Werte sind nur ein Beispiel (Simulator bringt mehr als Realistisch, Realistisch mehr als Arcade und hohe Ränge mehr als niedrige). Übernimm die Werte aus dem Event-Artikel: Gaijin ändert sie bei jedem Event.",
        "Os valores padrão são só um exemplo (simulador rende mais que realista, realista mais que arcade e ranks altos mais que baixos). Copie os do artigo do evento: a Gaijin muda em cada um."),
    "Hidden changes": ("Changements cachés", "Versteckte Änderungen", "Mudanças ocultas"), "Not in the notes": ("Absent des notes", "Nicht in den Notizen", "Fora das notas"),
    "In the notes": ("Dans les notes", "In den Notizen", "Nas notas"), "No notes": ("Sans notes", "Keine Notizen", "Sem notas"), "Armour": ("Blindage", "Panzerung", "Blindagem"),
    "Engine power": ("Puissance moteur", "Motorleistung", "Potência do motor"), "Durability": ("Résistance", "Widerstand", "Resistência"), "Guns": ("Canons", "Kanonen", "Canhões"),
    "Price history": ("Historique des prix", "Preisverlauf", "Histórico de preços"), "Everything": ("Tout", "Alles", "Tudo"), "Penetration": ("Pénétration", "Durchschlag", "Penetração"),
    "shell {n}": ("obus {n}", "Granate {n}", "projétil {n}"), "Reload multiplier": ("Multiplicateur de rechargement", "Nachlade-Multiplikator", "Multiplicador de recarga"),
    "3D ballistics": ("Balistique 3D", "3D-Ballistik", "Balística 3D"), "Aircraft": ("Avions", "Flugzeuge", "Aviões"), "Wing loading": ("Charge alaire", "Flächenbelastung", "Carga alar"),
    "Elevation": ("Hausse", "Erhöhung", "Elevação"), "Auto-rotate": ("Rotation auto", "Automatisch drehen", "Girar sozinho"), "From the gun": ("Depuis le canon", "Vom Geschütz", "Do canhão"),
    "Distances": ("Distances", "Entfernungen", "Distâncias"), "hp/t": ("ch/t", "PS/t", "cv/t"), "Never-exceed speed (Vne)": ("Vitesse à ne jamais dépasser (Vne)", "Höchstzulässige Geschwindigkeit (Vne)", "Velocidade nunca exceder (Vne)"),
    "Thrust to weight by altitude": ("Rapport poussée/poids selon l'altitude", "Schub-Gewicht-Verhältnis nach Höhe", "Relação empuxo/peso por altitude"),
    "Power per tonne by altitude": ("Puissance par tonne selon l'altitude", "Leistung pro Tonne nach Höhe", "Potência por tonelada por altitude"),
    "Compare up to three aircraft with the data of their flight model: power or thrust by altitude, wing loading, speeds and mass. Move your finger or mouse over the chart to see the values at each altitude.": ("Comparez jusqu'à trois avions avec les données de leur modèle de vol : puissance ou poussée selon l'altitude, charge alaire, vitesses et masse. Passez le doigt ou la souris sur le graphique pour voir les valeurs à chaque altitude.", "Vergleiche bis zu drei Flugzeuge mit den Daten ihres Flugmodells: Leistung oder Schub nach Höhe, Flächenbelastung, Geschwindigkeiten und Masse. Fahre mit dem Finger oder der Maus über das Diagramm, um die Werte in jeder Höhe zu sehen.", "Compare até três aviões com os dados do seu modelo de voo: potência ou empuxo por altitude, carga alar, velocidades e massa. Passe o dedo ou o rato pelo gráfico para ver os valores em cada altitude."),
    'Fire again': ('Tirer à nouveau', 'Erneut feuern', 'Disparar de novo'),
    'See inside': ("Voir l'intérieur", 'Innen ansehen', 'Ver por dentro'),
    'Show where it penetrates': ('Voir où ça pénètre', 'Zeigen, wo es durchschlägt', 'Ver onde penetra'),
    'Side-on': ('De côté', 'Seitlich', 'De lado'),
    'Spall hits': ('Les éclats touchent', 'Die Splitter treffen', 'Os estilhaços atingem'),
    'It is {mm} mm short: the shell breaks against the plate.': ("Il manque {mm} mm : l'obus se brise contre la plaque.", 'Es fehlen {mm} mm: Das Geschoss zerbricht an der Platte.', 'Faltam {mm} mm: o projétil parte-se contra a placa.'),
    'It goes in with {mm} mm to spare and explodes inside: shrapnel in every direction.': ("Il entre avec {mm} mm de marge et explose à l'intérieur : des éclats dans toutes les directions.", 'Es dringt mit {mm} mm Reserve ein und explodiert im Inneren: Splitter in alle Richtungen.', 'Entra com {mm} mm de sobra e explode lá dentro: estilhaços em todas as direções.'),
    'It goes in with {mm} mm to spare and sends spall inside the vehicle.': ('Il entre avec {mm} mm de marge et projette des éclats dans le véhicule.', 'Es dringt mit {mm} mm Reserve ein und schleudert Splitter ins Fahrzeug.', 'Entra com {mm} mm de sobra e lança estilhaços dentro do veículo.'),
    'The shaped-charge jet goes through with {mm} mm to spare: damage along a narrow line.': ('Le jet de la charge creuse traverse avec {mm} mm de marge : dégâts sur une ligne étroite.', 'Der Hohlladungsstrahl dringt mit {mm} mm Reserve durch: Schaden entlang einer schmalen Linie.', 'O jato da carga oca atravessa com {mm} mm de sobra: dano ao longo de uma linha estreita.'),
    'It hits at too steep an angle (over {g}°) and bounces off.': ('Il arrive avec un angle trop grand (plus de {g}°) et ricoche.', 'Es trifft in einem zu flachen Winkel (über {g}°) auf und prallt ab.', 'Chega com um ângulo grande demais (mais de {g}°) e ricocheteia.'),
    'It hits the ammo: in the game it can detonate and destroy the vehicle.': ('Il touche les munitions : dans le jeu, elles peuvent exploser et détruire le véhicule.', 'Es trifft die Munition: Im Spiel kann sie detonieren und das Fahrzeug zerstören.', 'Atinge a munição: no jogo pode detonar e destruir o veículo.'),
    'It knocks out {n} of {t} crew.': ("Il met hors de combat {n} des {t} membres d'équipage.", 'Es schaltet {n} von {t} Besatzungsmitgliedern aus.', 'Deixa fora de combate {n} de {t} tripulantes.'),
    'The spall does not hit any important module.': ('Les éclats ne touchent aucun module important.', 'Die Splitter treffen kein wichtiges Modul.', 'Os estilhaços não atingem nenhum módulo importante.'),
    'It has skirts: in the game they can set off HEAT before it reaches the hull.': ('Il a des jupes : dans le jeu, elles peuvent faire détoner la charge creuse avant la caisse.', 'Es hat Schürzen: Im Spiel können sie die Hohlladung vor der Wanne zünden.', 'Tem saias: no jogo podem detonar a carga oca antes de chegar ao casco.'),
    'Flies {s} s and arrives at {v} m/s': ('Vole {s} s et arrive à {v} m/s', 'Fliegt {s} s und kommt mit {v} m/s an', 'Voa {s} s e chega a {v} m/s'),
    'Shot from your {n} at {d} m': ('Tir depuis votre {n} à {d} m', 'Schuss von deinem {n} aus {d} m', 'Disparo do seu {n} a {d} m'),
    'Tap the target to fire there · drag to rotate': ('Touchez la cible pour y tirer · faites glisser pour tourner', 'Tippe auf das Ziel, um dorthin zu schießen · ziehen zum Drehen', 'Toque no alvo para disparar aí · arraste para girar'),
    'It damages modules, but the crew carries on.': ("Il endommage des modules, mais l'équipage continue.", 'Es beschädigt Module, aber die Besatzung macht weiter.', 'Danifica módulos, mas a tripulação continua.'),
    "Driver": ("Pilote", "Fahrer", "Motorista"), "autoloader": ("chargeur automatique", "Ladeautomat", "carregador automático"),
    "hp": ("ch", "PS", "cv"), "No": ("Non", "Nein", "Não"), "Skirts or screens": ("Jupes ou écrans", "Schürzen oder Schirme", "Saias ou telas"),
    'From behind, 30°': ("Par l'arrière, 30°", 'Von hinten, 30°', 'Por trás, 30°'),
    'From the front, 30°': ("Par l'avant, 30°", 'Von vorne, 30°', 'Pela frente, 30°'),
    'Head-on': ('De face', 'Frontal', 'De frente'),
    'Broadside': ('Par le travers', 'Breitseite', 'De través'),
    'Bow-on': ('Par la proue', 'Von vorne (Bug)', 'Pela proa'),
    'Stern-on': ('Par la poupe', 'Von hinten (Heck)', 'Pela popa'),
    'Stopped': ('Arrêtée', 'Gestoppt', 'Detida'),
    'Hit': ('Touché', 'Treffer', 'Impacto'),
    'Armour belt': ('Ceinture blindée', 'Panzergürtel', 'Cinturão blindado'),
    'Tail': ('Queue', 'Heck', 'Cauda'),
    'No armour at that spot': ('Pas de blindage à cet endroit', 'An dieser Stelle keine Panzerung', 'Sem blindagem nesse ponto'),
    'Ammo magazine': ('Soute à munitions', 'Munitionskammer', 'Paiol de munições'),
    'Bridge': ('Passerelle', 'Brücke', 'Ponte de comando'),
    'sweep': ('flèche', 'Pfeilung', 'enflechamento'),
    'jet': ('réacteur', 'Strahltriebwerk', 'jato'),
    'defensive': ('défensives', 'Abwehrwaffen', 'defensivas'),
    'It hits': ('Elle touche', 'Getroffen', 'Atinge'),
    'Turret': ('Tourelle', 'Turm', 'Torre'),
    'Armour plate': ('Plaque de blindage', 'Panzerplatte', 'Placa de blindagem'),
    'Plate behind the pilot': ('Plaque derrière le pilote', 'Platte hinter dem Piloten', 'Placa atrás do piloto'),
    'Planes': ('Avions', 'Flugzeuge', 'Aviões'),
    'Ships': ('Navires', 'Schiffe', 'Navios'),
    'See stats': ('Voir les statistiques', 'Statistiken ansehen', 'Ver estatísticas'),
    'Pin {n}': ('Épingler {n}', '{n} anheften', 'Fixar {n}'),
    'Unpin {n}': ('Désépingler {n}', '{n} lösen', 'Desafixar {n}'),
    'Stats, vehicles and battles are shown by StatShark (statshark.net), which lets us link to its site: they open in a new tab. Gaijin does not publish them without signing in. Your searches are only saved in this browser.': ("Les statistiques, les véhicules et les batailles sont affichés par StatShark (statshark.net), qui nous autorise à mettre un lien vers son site : ils s'ouvrent dans un nouvel onglet. Gaijin ne les publie pas sans connexion. Vos recherches ne sont enregistrées que dans ce navigateur.", 'Statistiken, Fahrzeuge und Gefechte zeigt StatShark (statshark.net), das uns erlaubt, auf seine Website zu verlinken: Sie öffnen sich in einem neuen Tab. Gaijin veröffentlicht sie nicht ohne Anmeldung. Deine Suchen werden nur in diesem Browser gespeichert.', 'As estatísticas, os veículos e as batalhas são mostrados pelo StatShark (statshark.net), que nos permite criar um link para o seu site: abrem num novo separador. A Gaijin não os publica sem iniciar sessão. As suas pesquisas só ficam guardadas neste navegador.'),
    'Search on StatShark': ('Rechercher sur StatShark', 'Auf StatShark suchen', 'Pesquisar no StatShark'),
    'Search for {n} on StatShark': ('Rechercher {n} sur StatShark', '{n} auf StatShark suchen', 'Pesquisar {n} no StatShark'),
    '«{n}» copied: paste it into the StatShark search box.': ('« {n} » copié : collez-le dans la recherche de StatShark.', '„{n}“ kopiert: Füge es in die Suche von StatShark ein.', '«{n}» copiado: cole-o na pesquisa do StatShark.'),
    'It could not be copied: type «{n}» into the StatShark search box.': ('Copie impossible : tapez « {n} » dans la recherche de StatShark.', 'Kopieren nicht möglich: Gib „{n}“ in die Suche von StatShark ein.', 'Não foi possível copiar: escreva «{n}» na pesquisa do StatShark.'),
    "Cambiar a español": ("Passer en espagnol", "Auf Spanisch wechseln", "Mudar para espanhol"), "Read the article": ("Lire l'article", "Artikel lesen", "Ler o artigo"),
    "Read the dev blog": ("Lire le dev blog", "Devblog lesen", "Ler o dev blog"), "Open planner ": ("Ouvrir le planificateur", "Planer öffnen", "Abrir planejador"),
})
MANUAL = {tl: {en: v[i] for en, v in _V.items()} for i, tl in enumerate(("fr", "de", "pt"))}


def leer_cache():
    try:
        with open(CACHE, encoding="utf-8") as f:
            return json.load(f)
    except (OSError, ValueError):
        return {}


def volcar_ingles():
    """Lee los textos en inglés de los módulos de la web con node."""
    js = """
const dir = process.argv[2];
const I = await import("file:///" + dir + "/i18n.js");
const G = await import("file:///" + dir + "/guia.js");
process.stdout.write(JSON.stringify({ TEXTOS: I.TEXTOS.en, NACIONES: I.NACIONES.en, TIPOS: I.TIPOS_EN, ROLES: I.ROLES.en,
  MODOS: I.MODOS_EN, ETIQUETAS: Object.fromEntries(Object.keys(I.ETIQUETAS_ES).map((k) => [k, k])), GUIA: G.GUIA.en }));
"""
    with tempfile.TemporaryDirectory() as tmp:
        ruta = os.path.join(tmp, "volcar.mjs")
        with open(ruta, "w", encoding="utf-8") as f:
            f.write(js)
        sal = subprocess.run(["node", ruta, DOCS.replace("\\", "/")], capture_output=True, check=True)
    return json.loads(sal.stdout.decode("utf-8"))


def preparar(texto):
    """HTML para el traductor: el texto normal escapado y lo fijo dentro de <span translate="no">."""
    partes = re.split(r"(<[^>]+>)", texto)
    for i in range(0, len(partes), 2):
        trozo = html.escape(partes[i], quote=False)
        partes[i] = PATRON.sub(r'<span translate="no">\1</span>', trozo)
    return "".join(partes)


def limpiar(texto, tl, origen):
    texto = texto.replace("​", "").replace("﻿", "")
    texto = re.sub(r'<span translate="no">(.*?)</span>', r"\1", texto)
    partes = re.split(r"(<[^>]+>)", texto)
    for i in range(0, len(partes), 2):
        partes[i] = html.unescape(partes[i])
    texto = "".join(partes)
    # Espacios que mete el traductor alrededor de lo protegido: «( .wrpl )», «Entertainment .»
    texto = re.sub(r"\(\s+", "(", texto)
    texto = re.sub(r"\s+([.,)])", r"\1", texto)
    if tl != "fr":
        texto = re.sub(r"\s+([;:!?»])", r"\1", texto)
    if tl == "de":
        texto = re.sub(r"(?<=\w) -(?=\w)", "-", texto)  # «BR -Änderung» -> «BR-Änderung»
    # El código (<code>) va tal cual el original
    codigos = re.findall(r"<code>.*?</code>", origen)
    if codigos and len(codigos) == len(re.findall(r"<code>.*?</code>", texto)):
        it = iter(codigos)
        texto = re.sub(r"<code>.*?</code>", lambda m: next(it), texto)
    for pat, rep in GLOSARIO.get(tl, []):
        texto = re.sub(pat, rep, texto)
    return texto.strip()


def correcto(origen, trad):
    """La traducción conserva las variables y las etiquetas HTML del original."""
    var = lambda s: sorted(re.findall(r"\{[a-z0-9_]+\}", s))
    tags = lambda s: sorted(re.findall(r"</?([a-z0-9]+)", s))
    return var(origen) == var(trad) and tags(origen) == tags(trad)


def traducir(textos, tl, cache):
    pend = sorted({x for x in textos if x and x.strip() and f"{tl}:{x}" not in cache})
    lote, tam = [], 0

    def enviar():
        if not lote:
            return
        fuentes = []
        for x in lote:
            for pat, sus in JERGA:
                x = re.sub(pat, sus, x)
            fuentes.append(preparar(x))
        res = traductor._peticion(fuentes, "en", DESTINO[tl])
        for x, r in zip(lote, res):
            r = limpiar(r, tl, x)
            cache[f"{tl}:{x}"] = r if correcto(x, r) else x
        time.sleep(0.5)

    for x in pend:
        if tam + len(x) > 3500 and lote:
            enviar()
            lote, tam = [], 0
        lote.append(x)
        tam += len(x)
    enviar()
    def glosar(r):
        # El glosario también se aplica a lo que ya estaba en la caché (así un arreglo nuevo vale para todo)
        r = re.sub(r"\s+…", "…", r.replace("​", "").replace("﻿", ""))
        for pat, sus in GLOSARIO.get(tl, []):
            r = re.sub(pat, sus, r)
        return r
    return {x: MANUAL[tl].get(x) or glosar(cache.get(f"{tl}:{x}", x)) for x in textos}


def main():
    pedidos = [x for x in sys.argv[1:] if x in IDIOMAS] or list(IDIOMAS)
    en = volcar_ingles()
    cache = leer_cache()
    textos = list(en["TEXTOS"].values()) + list(en["NACIONES"].values()) + list(en["TIPOS"].values()) + list(en["ROLES"].values()) \
        + list(en["MODOS"].values()) + list(en["ETIQUETAS"].values())
    for g in en["GUIA"]:
        textos += [g["titulo"], g["intro"]] + [x for par in g["items"] for x in par]
    for tl in pedidos:
        tr = traducir(textos, tl, cache)
        with open(CACHE, "w", encoding="utf-8") as f:
            json.dump(cache, f, ensure_ascii=False, indent=0, sort_keys=True)
        mapa = lambda d: {k: tr.get(v, v) for k, v in d.items()}
        salida = {
            "TEXTOS": mapa(en["TEXTOS"]), "NACIONES": mapa(en["NACIONES"]), "TIPOS": mapa(en["TIPOS"]), "ROLES": mapa(en["ROLES"]),
            "MODOS": mapa(en["MODOS"]), "ETIQUETAS": mapa(en["ETIQUETAS"]),
            "GUIA": [{**g, "titulo": tr[g["titulo"]], "intro": tr[g["intro"]], "items": [[tr[a], tr[b]] for a, b in g["items"]]} for g in en["GUIA"]],
        }
        iguales = sum(1 for k, v in en["TEXTOS"].items() if salida["TEXTOS"][k] == v)
        cab = (f"/* SpapeWT · textos en {IDIOMAS[tl]} (traducción automática desde el inglés con idiomas.py; no editar a mano:\n"
               f"   los cambios se hacen en i18n.js / guia.js y se vuelve a ejecutar idiomas.py) */\n")
        with open(os.path.join(DOCS, f"i18n-{tl}.js"), "w", encoding="utf-8", newline="\n") as f:
            f.write(cab + "export default " + json.dumps(salida, ensure_ascii=False, separators=(",", ":")) + ";\n")
        print(f"{tl}: {len(en['TEXTOS'])} textos ({iguales} iguales que en inglés)")


if __name__ == "__main__":
    main()
