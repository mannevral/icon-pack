package czr.iconpack;

import android.content.Context;
import android.content.res.XmlResourceParser;

import org.xmlpull.v1.XmlPullParser;
import org.xmlpull.v1.XmlPullParserException;

import java.io.IOException;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/** Reads both classic icon-pack mappings and modern monochrome package mappings. */
final class AppFilter {
    final Set<String> components = new HashSet<>();
    final Set<String> packages = new HashSet<>();
    final List<String> drawables = new ArrayList<>();

    static AppFilter load(Context context) {
        AppFilter result = new AppFilter();
        Set<String> seen = new HashSet<>();
        parse(context, R.xml.appfilter, (parser) -> {
            String component = parser.getAttributeValue(null, "component");
            String drawable = parser.getAttributeValue(null, "drawable");
            if (component != null && component.startsWith("ComponentInfo{") && component.endsWith("}")) {
                String value = component.substring(14, component.length() - 1);
                result.components.add(value);
                int slash = value.indexOf('/');
                if (slash > 0) result.packages.add(value.substring(0, slash));
            }
            if (drawable != null && seen.add(drawable)) result.drawables.add(drawable);
        });
        parse(context, R.xml.grayscale_icon_map, (parser) -> {
            String pkg = parser.getAttributeValue(null, "package");
            if (pkg != null && !pkg.isEmpty()) result.packages.add(pkg);
        });
        return result;
    }

    private interface TagConsumer { void accept(XmlResourceParser parser); }

    private static void parse(Context context, int resource, TagConsumer consumer) {
        try (XmlResourceParser parser = context.getResources().getXml(resource)) {
            int event = parser.getEventType();
            while (event != XmlPullParser.END_DOCUMENT) {
                if (event == XmlPullParser.START_TAG) consumer.accept(parser);
                event = parser.next();
            }
        } catch (XmlPullParserException | IOException e) {
            throw new IllegalStateException("Icon mapping XML is unreadable: " + resource, e);
        }
    }
}
