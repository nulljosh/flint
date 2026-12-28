import SwiftUI

struct SplashView: View {
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    @State private var stoneIn = false
    @State private var lit = false
    @State private var titleIn = false

    private let ink = Color(hex: "ffffff")

    var body: some View {
        ZStack {
            Color(hex: "001f3f").ignoresSafeArea()

            VStack(spacing: 24) {
                // The mark in two pieces on one 200 pt canvas: the stone settles,
                // then its edge catches fire.
                ZStack {
                    Image("SplashStone")
                        .resizable()
                        .foregroundStyle(ink)
                        .opacity(stoneIn ? 1 : 0)
                        .offset(y: stoneIn ? 0 : 12)
                    Image("SplashFire")
                        .resizable()
                        .foregroundStyle(Color(hex: "ffdc00"))
                        .shadow(color: Color(hex: "ffdc00").opacity(lit ? 0.7 : 0), radius: lit ? 18 : 0)
                        .scaleEffect(lit ? 1 : 0.96, anchor: .center)
                        .opacity(lit ? 1 : 0)
                }
                .frame(width: 200, height: 200)

                VStack(spacing: 8) {
                    Text("Flint")
                        .font(.system(size: 40, weight: .bold, design: .default))
                        .foregroundStyle(ink)
                    Text("Ideas worth building.")
                        .font(.subheadline)
                        .foregroundStyle(ink.opacity(0.65))
                }
                .opacity(titleIn ? 1 : 0)
                .offset(y: titleIn ? 0 : 8)
            }
        }
        .task {
            if reduceMotion {
                stoneIn = true; lit = true; titleIn = true
                return
            }
            withAnimation(.easeOut(duration: 0.4)) { stoneIn = true }
            try? await Task.sleep(for: .seconds(0.35))
            withAnimation(.spring(response: 0.5, dampingFraction: 0.55)) { lit = true }
            try? await Task.sleep(for: .seconds(0.2))
            withAnimation(.easeOut(duration: 0.5)) { titleIn = true }
        }
    }
}

#Preview {
    SplashView()
        .frame(width: 900, height: 650)
}
