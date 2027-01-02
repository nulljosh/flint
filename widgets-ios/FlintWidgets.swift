import WidgetKit
import SwiftUI

@main
struct FlintWidgets: WidgetBundle {
    var body: some Widget {
        HotPostsWidget()
        NewPostsWidget()
        StatsWidget()
    }
}
