# Financial control

Status: implemented in the game.

## Goal

Let the manager decide how club money is divided and spent, with one clear view of the balance and every allocation.

## Budget pots

- **Transfers:** one-off fees and transfer offers.
- **Bank:** unallocated club cash. Sponsorship payments and monthly net operating income accrue here.
- **Player wages:** the maximum monthly total for player contracts and open offers.
- **Staff:** coaching, medical and other non-scout staff wages and compensation.
- **Scouting:** a protected part of the staff budget for the scout and analyst.
- **Academy reserve:** cash held for academy improvements. Academy running costs are shown in the books and look-ahead; youth staff wages remain in the staff budget.

## Control rules

- Sponsorship payments and monthly net operating income enter the bank. Player sale proceeds enter the transfer budget.
- Opening uncommitted cash is placed in the bank without changing the club's total balance. Existing academy reserves and open offers remain covered; the manager can top up transfers from the bank when needed.
- A new save also starts with a separate bank float equal to one month of its actual player wages, staff costs and ground costs. This does not reduce the opening transfer budget; monthly income and spending then change the bank balance normally.
- The manager can move cash from the bank into the transfer budget with a separate top-up control. This leaves wage, staff and academy allocations alone.
- The manager can adjust wage, staff, scouting and academy allocations at any time. Committed offers, existing wage bills and contracts cannot be unfunded by an allocation change.
- Transfers and wages remain linked at a 12-month rate when funds move between those two pots.
- Staff allocation is an annual target and persists across seasons. Scouting is a separate protected allocation inside it. Existing staff contracts are protected. Academy reserve is cash held for the next academy improvement and is released as soon as the project is ordered.
- Academy upkeep and existing staff contracts are shown before the manager confirms a change. If the proposed allocations cannot cover them, show the shortfall and prevent new commitments until the manager resolves it.
- Income projections remain estimates. Only confirmed bank cash can be topped up; projected seasonal income cannot be spent early.
- The page shows current bank cash, the transfer budget after the proposed top-up, and open commitments.

## Screen

The allocation panel sits under Club → Finances and beside the transfer budget. It shows bank cash, a separate bank-to-transfer top-up, and the transfer balance after the proposed move. It also shows wage, staff, scouting and academy allocations, plus committed costs.

## Implementation order

1. Add a saved allocation model with backward-compatible defaults for existing saves.
2. Add server-side validation and reserve calculations so offers and commitments cannot spend the same money twice.
3. Add the allocation controls beside the transfer and wage budgets.
4. Protect academy reserves from transfer offers and stadium projects; use the reserve for academy improvements.
