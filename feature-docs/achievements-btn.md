As user I want to see a button that will show another user's achievements in a modal window. It should be presented on on:
1. My Partner page on each partner card
2. Find match page on each discover user card and on requests user cards

It should open a modal window with a list of achievements divided by category, this window should have a button "Compare Achievements" and it will allow to compare achievements side by side

It adds more motivation to user to get more achievements and use our session gamification.

AC:
1. button should have an icon of Achievements (see Lucide icons)
2. on click it should show modal (shadcn component) window with all achievemnts list (not grid), list should be scrollable and mark user's earnd ones with date
3. after the list we should have a checkbox (shadcn component) that will have text "Compare achievements"
4. once "Compare achievements" is toggled it should show small sidebar on the right with same list and marked current users achievements with earned date (virtually the same as we have on /achievements page)

layout:

|------------------------------------------|
| |                      |                 |
| |                      | (if checkbox selected)|
| |     target user's    |      current    |
| |       list           |        user's   |
| |                      |          list   |
|------------------------------------------|