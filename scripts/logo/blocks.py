# One bevelled block, drawn like the in-game .nx-tile (light top/left, dark bottom/right, gloss)
def block(x, y, s, fill, outline='#111111', ow=0, bev=None):
    b = bev if bev is not None else s * 0.16
    r = s * 0.12
    out = []
    if ow:
        out.append(f'<rect x="{x-ow/2:.2f}" y="{y-ow/2:.2f}" width="{s+ow:.2f}" height="{s+ow:.2f}" rx="{r+ow/2:.2f}" fill="{outline}"/>')
    out.append(f'<g clip-path="url(#c{int(x*10)}_{int(y*10)})">')
    out.append(f'<clipPath id="c{int(x*10)}_{int(y*10)}"><rect x="{x}" y="{y}" width="{s}" height="{s}" rx="{r}"/></clipPath>')
    out.append(f'<rect x="{x}" y="{y}" width="{s}" height="{s}" fill="{fill}"/>')
    # bevel: top + left light, bottom + right dark (mitred)
    X2, Y2 = x + s, y + s
    out.append(f'<polygon points="{x},{y} {X2},{y} {X2-b},{y+b} {x+b},{y+b}" fill="#ffffff" fill-opacity=".62"/>')
    out.append(f'<polygon points="{x},{y} {x+b},{y+b} {x+b},{Y2-b} {x},{Y2}" fill="#ffffff" fill-opacity=".36"/>')
    out.append(f'<polygon points="{X2},{y} {X2},{Y2} {X2-b},{Y2-b} {X2-b},{y+b}" fill="#000000" fill-opacity=".26"/>')
    out.append(f'<polygon points="{x},{Y2} {X2},{Y2} {X2-b},{Y2-b} {x+b},{Y2-b}" fill="#000000" fill-opacity=".45"/>')
    # gloss on the face
    out.append(f'<path d="M{x+b},{y+b} H{X2-b} V{y+b+(s-2*b)*0.42} Q{x+s/2},{y+b+(s-2*b)*0.56} {x+b},{y+b+(s-2*b)*0.46} Z" fill="#ffffff" fill-opacity=".28"/>')
    out.append('</g>')
    return '\n'.join(out)
