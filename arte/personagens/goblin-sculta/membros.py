# Pé e mão esquerdos do goblin (Sculta-Pipe). Z para cima, frente em -Y. O jogo espelha para o lado direito.
def ell(x, y, z, a, b, c) = sphere(1) | scale(a, b, c) | move(x, y, z)
def lock(pts, r, end=0.8) = sweep(circle2d(r, segs=12), bezier(pts, segs=8), scale_end=end, cap="round")
# Pé: origem no chão, embaixo do tornozelo. Dedão para dentro (-X).
foot = ell(0, 0.002, 0.1, 0.035, 0.038, 0.06) | smooth_add(ell(0, 0.022, 0.034, 0.04, 0.042, 0.036), 0.02) | smooth_add(ell(0.004, -0.045, 0.046, 0.044, 0.062, 0.034), 0.025) | smooth_add(ell(0.01, -0.092, 0.03, 0.054, 0.04, 0.027), 0.02)
foot = foot | smooth_add(ell(-0.024, -0.137, 0.021, 0.021, 0.027, 0.02), 0.007) | smooth_add(ell(0.01, -0.136, 0.018, 0.0155, 0.024, 0.0165), 0.005) | smooth_add(ell(0.036, -0.126, 0.0165, 0.0145, 0.022, 0.015), 0.005) | smooth_add(ell(0.058, -0.11, 0.015, 0.0135, 0.02, 0.0135), 0.005)
foot = foot | cut(box(0.4, 0.5, 0.1, at=(0, 0, -0.05)))
# Mão: origem no pulso, dedos para baixo, palma para dentro (-X), polegar para a frente.
hand = ell(0, 0, 0.008, 0.028, 0.032, 0.036) | smooth_add(ell(0.002, -0.002, -0.04, 0.025, 0.043, 0.044), 0.018)
hand = hand | smooth_add(lock([(0.004, -0.031, -0.062), (0.01, -0.044, -0.1), (-0.012, -0.045, -0.128)], 0.0135), 0.007) | smooth_add(lock([(0.004, -0.01, -0.066), (0.012, -0.014, -0.112), (-0.012, -0.015, -0.142)], 0.014), 0.007) | smooth_add(lock([(0.004, 0.012, -0.064), (0.01, 0.017, -0.108), (-0.012, 0.018, -0.135)], 0.0135), 0.007) | smooth_add(lock([(0.004, 0.031, -0.058), (0.008, 0.045, -0.092), (-0.01, 0.047, -0.114)], 0.012), 0.007)
hand = hand | smooth_add(lock([(-0.002, -0.028, -0.018), (-0.008, -0.062, -0.04), (-0.018, -0.062, -0.08)], 0.0145), 0.01)
