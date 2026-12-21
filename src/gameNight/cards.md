# Game Night card rule contracts

All engines are original dependency-free TypeScript. Chips are virtual, cannot be bought and have no monetary value. `actCards` clones before validation, throws for illegal actions, and returns a new state. Randomness and time can be injected for repeatable tests. The room owns authorization, timers and persistence. The engine rejects unknown players and wrong turns; host permissions for `next` are the room's responsibility.

Card IDs 0–51 encode four suits and ranks A–K. Blackjack's six-deck shoe intentionally repeats these face IDs; UI list keys must include index. Bust uses the literal numbers 1–12. Fisher–Yates shuffles use the room's supplied random source. No deck order or face-down claim contents enters any projection.

## Poker

Texas Hold'em: one standard 52-card deck per hand; 1000 starting chips, fixed 10/20 blinds, no antes, no rake. Dealer starts at seat zero and moves clockwise among surviving players. Heads-up dealer is small blind and acts first before the flop. Burn one card before flop/turn/river. Players act clockwise. `raise.amount` is the total street commitment, not the increment. Minimum full raise starts at 20; a smaller raise requires all-in. A short all-in does not reopen action until cumulative increases since a player's last action reach the last full raise size. No raising when no opponent can put in additional chips. Uncalled excess is returned through its uncontested contribution tier.

A completed betting street advances automatically. All-in runouts reveal the board without requiring phantom actions. A fold to one contender settles immediately. Contributions form side pots; folded money remains in pots but folded players are ineligible. Best five of seven wins, including ace-low straights. Ties split equally, with odd chips allocated clockwise left of dealer. After ten hands or one surviving stack, highest chips wins; ties are shared. Reveal displays surviving showdown hands. Deck exhaustion is impossible for a valid maximum eight-player hand (16 hole cards, 5 board, 3 burns).

## Blackjack

One fresh shuffled six-deck shoe (312 cards) per hand; 1–8 players, 1000 starting chips, ten hands. The shoe supports all eight players splitting and drawing without midhand exhaustion. Players bet even integers >=2 to guarantee whole-chip 3:2 natural payouts. Depleted players sit out. Once every solvent player bets, deal two cards each and two to dealer. Dealer hole card and other players' hands stay private until settlement. Naturals auto-stand; dealer natural settles immediately.

Players act in seat order. Hit, stand, double on the first two cards, and one rank-matched split are supported. Double after split is allowed. Split aces receive one card each and auto-stand. Split 21 is ordinary 21, not a natural. Dealer stands on all 17s including soft17. Natural pays 3:2 profit, ordinary win 1:1, push returns stake, bust loses. A natural ties dealer natural and beats nonnatural 21. Bets are deducted before play; settlement returns full payout including stake. All ten hands or no solvent players ends the game; highest chip stacks win, with shared ties.

## Cheat

One 52-card deck is fully dealt clockwise, so initial hands may differ by one. Turn claims progress A–K cyclically. Choose 1–4 cards from your own hand, removed face-down into the shared pile. Claims open a mandatory five-second challenge window; the actor cannot challenge. First accepted challenge resolves: any mismatched rank makes actor collect the entire pile, otherwise challenger collects it. Next turn is clockwise after the claimant regardless of challenger/outcome. A claimant with an empty hand wins only after the window closes or an unsuccessful challenge. A successful challenge restores cards and prevents victory. Without challenge, the pile remains for later claims. The room must arm an alarm at `pending.deadline`, calling `actCards(state, '__timer', {type:'timeout'}, now)`. The deadline is exclusive for challenges. No skips or passes.

## Bust or Stay

Fresh deck each round: four copies of each integer 1–12 (48 cards). Players take one action per clockwise turn: draw or bank. Bank adds unbanked sum permanently. Drawing a duplicate discards all unbanked points and eliminates that player from the round. Seven unique numbers automatically bank their sum plus 15. Banked/busted players are skipped. Exhaustion automatically banks all surviving unbanked hands without a seven-card bonus. End the round once all players are banked/busted; end the game after a completed round with any score >=200. Highest score wins, ties shared. New round starter rotates one seat. No live turn timeout in these four games: only Cheat's challenge window is timed; inactivity expiry and host controls remain room responsibilities.

## Reuse review

- PokerSolver (`goldfire/pokersolver`): verified MIT license, copyright 2016 James Simpson and GoldFire Studios; inspected upstream HEAD `f6dff13e898a2190f70e5f4f8d7c1bc7089f7968`. It provides evaluation only, not betting/side pots. The tiny original exhaustive five-card evaluator avoids a dependency and integrates directly with worker ESM. No source copied.
- TypeDeck (`mitch-b/typedeck`): verified MIT license, copyright 2017 Mitchell Barry. Its general card abstractions are unnecessary for numeric-ID deck operations shared by these engines. No source copied.
- AustinGabriel/Public-Domain-and-CC0-Playing-Cards: repository metadata identifies CC0-1.0. No art imported; cards use accessible text/suit glyphs in original UI, avoiding asset weight and provenance ambiguity.

These are evaluated candidates, not redistributed dependencies. Existing qrcode-generator and React are reused by platform UI. Full repository notices are maintained separately by the platform owner.

## Verification

`node --test src/gameNight/cards.test.mjs` currently passes 14 tests. Coverage includes deterministic manifests/shuffle; ranking/wheel/seven-card choice; invalid-action atomicity; ten-hand flow; short all-in reopening; all-in side pots; odd split chips; 105 seeded varied-betting poker games with chip conservation per action; natural, soft17, double and split-ace payout; private projections; fifteen eight-player ten-hand Blackjack games including splitting; final-card challenge timing/privacy; bust duplicates, seven-card bonus, exhaustion and threshold ties. Transport, UI and live deployment require the platform's integration/browser release checks.
