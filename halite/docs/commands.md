# Commands

Everything that Halite does can be typed. Press `/` for the command line. Write several commands with `;` between them, or one on each line of a `.txt` file and drop that on the window. `<…>` is needed and `[…]` can be left out.

## Structures

| Command | What it does | For example |
| --- | --- | --- |
| `open <structure>` | Open a structure from the library, or one of the Crystallography Open Database by its number | `open salt` |
| `close [name]` | Close a structure, or all of them | `close salt` |
| `show <what>` | Show another structure that is open, or show hidden atoms again | `show salt` |
| `hide <what>` | Hide an element or a site | `hide Na` |
| `beside <other>` | Show two structures side by side, turning together | `beside graphite` |

## The crystal

| Command | What it does | For example |
| --- | --- | --- |
| `repeat <a> [b] [c]` | Repeat the cell along a, b and c | `repeat 3 3 3` |
| `boundary [on]` | Show atoms on the sides of the block at every equivalent place, as in textbooks | `boundary off` |
| `complete [on]` | Finish molecules and polyhedra that stick out of the block | `complete off` |
| `trim [on]` | Cut atoms off at the sides of the cell, so that only what belongs to it is left | `trim on` |
| `cell [on]` | Draw the unit cell | `cell off` |
| `primitive [on]` | Draw the smallest cell that repeats to the same crystal | `primitive on` |
| `unique [on]` | Show only the atoms that the file lists, before symmetry makes the others out of them | `unique on` |
| `grain [on, off, bonds, or planes]` | Show the shape of a whole crystal, from its faces and how far each is from the middle, or the shape that breaks the fewest bonds | `grain 1 0 0 at 1 1 1 1 at 1.3` |
| `symmetry <kinds, or off>` | Draw the axes that the crystal can be turned about, its mirrors and its centres | `symmetry 4 mirrors` |
| `defect <what> [atom, or element and place] [element]` | Break the pattern: take an atom out, swap it for another element, or add one in between | `defect swap 0@0:0:0 K` |
| `cut <shape> [atom or plane] [size]` | Show only what is around an atom, or between two planes | `cut sphere Na 6` |

## Drawing

| Command | What it does | For example |
| --- | --- | --- |
| `style <style> [percent, for ellipsoids]` | Draw atoms as balls and sticks, at full size, as a frame of wires, or as ellipsoids that show how they shake | `style space-filling` |
| `radii <radii>` | Choose which sizes atoms have: as ions, as neutral atoms, or by van der Waals | `radii atomic` |
| `color <what> <color>` | Give an element or a site a colour, or colour all atoms by something | `color Na teal` |
| `transparency <element> <amount>` | Make an element clear, from 0 (solid) to 1 (gone) | `transparency Cl 0.6` |
| `label <what>` | Write on each atom what it is, or which part of it belongs to the cell | `label element` |
| `bonds [on, or element] [element] [length]` | Draw bonds or not, or say how long a bond between two elements may be, in ångströms | `bonds Ti O 2.2` |
| `polyhedra <element, cations, anions or off>` | Draw the solid that the neighbours of an element make | `polyhedra Ti` |
| `set <setting> <value>` | Change how everything is drawn | `set perspective on` |

## The view

| Command | What it does | For example |
| --- | --- | --- |
| `look <along>` | Look along a, b or c, along a direction [1 1 0], or straight at a plane (1 1 1) | `look c` |
| `fit [atom]` | Show everything again, or go to an atom | `fit` |
| `rock <on>` | Turn slowly to and fro, which makes depth easier to see | `rock on` |

## Atoms

| Command | What it does | For example |
| --- | --- | --- |
| `select <atoms>` | Select atoms: by element, site, layer or what they are near | `select O near Ti 2.2` |
| `isolate <atoms>` | Show some atoms, or one with its neighbours, and fade the rest | `isolate Ti` |
| `neighbours [site]` | List the nearest neighbours of each site, or of one | `neighbours Na` |
| `measure <atom> <atom> [atom]` | Measure the distance between two atoms, or the angle at the middle one of three | `measure 0@0:0:0 4@0:0:0` |

## Packing

| Command | What it does | For example |
| --- | --- | --- |
| `layers [on]` | Colour close-packed layers A, B and C | `layers on` |
| `holes <kind>` | Mark the gaps between close-packed atoms | `holes octahedral` |
| `stack <layers> [holes]` | Stack layers of spheres, such as ABC, and fill the holes between them | `stack ABC octahedral` |
| `packing` | Work out how much of the space the atoms fill | `packing` |
| `lattice <lattice, cell and atoms>` | Make a crystal of your own from a lattice, a cell and the atoms at each point | `lattice cubic F 5.64 / Na 0 0 0 / Cl 0.5 0 0` |

## Planes and directions

| Command | What it does | For example |
| --- | --- | --- |
| `plane <h k l> [family, or which one]` | Show a plane by its Miller indices, or all that are parallel to it | `plane 1 1 1 family` |
| `equivalent <h k l>` | List the planes that symmetry makes out of one | `equivalent 1 0 0` |
| `through <atom> <atom> <atom>` | Show the plane through three atoms | `through 0@1:0:0 0@0:1:0 0@0:0:1` |
| `direction <u v w>` | Draw a direction [u v w] as an arrow | `direction 1 1 0` |
| `slice <h k l> [which one]` | Keep only the atoms on a plane, and look at it straight on | `slice 1 1 0 1` |

## Diffraction

| Command | What it does | For example |
| --- | --- | --- |
| `pattern <setting> <value>` | Choose the X-rays, the size of the crystals, and another structure or a measured pattern to compare with | `pattern xray Mo` |
| `reciprocal [what] [on or off, degrees, or a direction]` | Show one point for each set of planes, all or a layer of them, and the sphere that says which scatter | `reciprocal turn 20` |
| `peaks` | List the peaks of the powder pattern | `peaks` |

## Scenes and pictures

| Command | What it does | For example |
| --- | --- | --- |
| `scene <what> <name> [note]` | Keep how everything looks under a name, go back to it, or remove it | `scene keep overview` |
| `lesson <title or text> <words>` | Give your scenes a title and an introduction, to make a lesson of them | `lesson title "Why salt is a cube"` |
| `question <question, or remove> [answer]` | Add a question to the lesson, with an answer that Halite can check, or remove one | `question "How many neighbours has sodium?" 6` |
| `picture [width] [height] [background]` | Save a picture as PNG, in pixels | `picture 1600 1200 white` |

## Help

| Command | What it does | For example |
| --- | --- | --- |
| `undo [steps]` | Take back the last command, or the last few | `undo` |
| `redo [steps]` | Do again what was taken back | `redo` |
| `tour [name]` | Start a guided tour | `tour salt` |
| `help [command]` | List the commands, or explain one | `help plane` |
